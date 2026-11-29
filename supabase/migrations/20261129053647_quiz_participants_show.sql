-- Only quiz participation is stored here; the official attendance is untouched.
alter table seed.qt_quizzes add column roster_confirmed boolean not null default false;
create table seed.qt_participants (
  quiz_id uuid not null,
  organization_id uuid not null,
  ministry_group text not null default 'elementary' check (ministry_group='elementary'),
  child_id text not null,
  primary key (quiz_id,child_id),
  foreign key (quiz_id,organization_id,ministry_group) references seed.qt_quizzes(id,organization_id,ministry_group) on delete cascade,
  foreign key (child_id,organization_id,ministry_group) references seed.children(id,organization_id,ministry_group)
);
create index qt_participant_child on seed.qt_participants(child_id,organization_id,ministry_group);
alter table seed.qt_participants enable row level security;
revoke all on seed.qt_participants from public,anon,authenticated;
grant select,insert,delete on seed.qt_participants to service_role;
create policy qt_server_participants on seed.qt_participants to service_role
  using (organization_id='00000000-0000-0000-0000-000000000001')
  with check (organization_id='00000000-0000-0000-0000-000000000001');

create function seed.qt_roster_rows(p_id uuid)
returns table(child_id text, name text, grade integer, reason text, selected boolean)
language sql stable security invoker set search_path='' as $$
  with roster as (
    select c.id,c.name,left(trim(cl.name),1)::integer grade,q.roster_confirmed,
      case when exists(select 1 from seed.qt_draws d join seed.qt_quizzes prev on prev.id=d.quiz_id
        where prev.organization_id=q.organization_id and prev.ministry_group=q.ministry_group
          and prev.week_start=q.week_start-7 and d.child_id=c.id and d.outcome='correct') then 'previous_winner'
      when exists(select 1 from seed.qt_draws d where d.quiz_id=q.id and d.child_id=c.id and d.outcome='correct') then 'winner'
      when exists(select 1 from seed.qt_draws d where d.quiz_id=q.id and d.child_id=c.id and d.outcome='absent') then 'absent'
      else null end reason,
      exists(select 1 from seed.qt_participants p where p.quiz_id=q.id and p.child_id=c.id) included
    from seed.qt_quizzes q
    join seed.children c on c.organization_id=q.organization_id and c.ministry_group=q.ministry_group
    join seed.classes cl on cl.id=c.class_id and cl.organization_id=c.organization_id and cl.ministry_group=c.ministry_group
    join seed.get_child_long_absence_states(null) la on la.child_id=c.id
    where q.id=p_id and q.organization_id='00000000-0000-0000-0000-000000000001' and q.ministry_group='elementary'
      and c.is_active and not c.is_inactive and not la.is_long_term_absent and trim(cl.name) ~ '^[1-6]학년$'
  ) select id,name,grade,reason,reason is null and (not roster_confirmed or included) from roster;
$$;

create function seed.qt_roster(p_date date,p_teacher text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes;
begin
  perform seed.qt_check_teacher(p_teacher);
  select * into strict q from seed.qt_quizzes where service_date=p_date
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary';
  return jsonb_build_object('date',q.service_date,'revision',q.revision,'stage',q.stage,'confirmed',q.roster_confirmed,
    'children',(select coalesce(jsonb_agg(jsonb_build_object('id',r.child_id,'name',r.name,'grade',r.grade,
      'reason',r.reason,'selected',r.selected) order by r.grade,r.name,r.child_id),'[]'::jsonb) from seed.qt_roster_rows(q.id) r));
end $$;

create function seed.qt_set_roster(p_date date,p_teacher text,p_revision integer,p_ids text[]) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes;
begin
  perform seed.qt_check_teacher(p_teacher);
  if p_ids is null or cardinality(p_ids)>1000 or p_revision is null then raise exception 'QUIZ_INVALID_ROSTER'; end if;
  select * into strict q from seed.qt_quizzes where service_date=p_date
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary' for update;
  if q.revision<>p_revision then raise exception 'QUIZ_CONFLICT'; end if;
  if q.stage<>'draft' then raise exception 'QUIZ_TRANSITION'; end if;
  if exists(select 1 from unnest(p_ids) i where i is null or not exists
    (select 1 from seed.qt_roster_rows(q.id) r where r.child_id=i and r.reason is null)) then raise exception 'QUIZ_INVALID_ROSTER'; end if;
  delete from seed.qt_participants where quiz_id=q.id;
  insert into seed.qt_participants(quiz_id,organization_id,ministry_group,child_id)
    select q.id,q.organization_id,q.ministry_group,i from (select distinct unnest(p_ids) i) ids;
  update seed.qt_quizzes set roster_confirmed=true,revision=revision+1 where id=q.id;
  return seed.qt_roster(p_date,p_teacher);
end $$;

revoke all on function seed.qt_roster_rows(uuid),seed.qt_roster(date,text),seed.qt_set_roster(date,text,integer,text[]) from public,anon,authenticated;
grant execute on function seed.qt_roster_rows(uuid),seed.qt_roster(date,text),seed.qt_set_roster(date,text,integer,text[]) to service_role;

create or replace function seed.qt_candidates(p_id uuid) returns table(child_id text)
language sql stable security invoker set search_path='' as $$
  select c.id from seed.qt_quizzes q
  join seed.children c on c.organization_id=q.organization_id and c.ministry_group=q.ministry_group
  join seed.classes cl on cl.id=c.class_id and cl.organization_id=c.organization_id and cl.ministry_group=c.ministry_group
  join seed.get_child_long_absence_states(null) la on la.child_id=c.id
  where q.id=p_id and q.organization_id='00000000-0000-0000-0000-000000000001' and q.ministry_group='elementary'
    and (not q.roster_confirmed or exists(select 1 from seed.qt_participants p where p.quiz_id=q.id and p.child_id=c.id))
    and c.is_active and not c.is_inactive and not la.is_long_term_absent
    and trim(cl.name) ~ '^[1-6]학년$'
    and ((q.position in (1,3) and left(trim(cl.name),1) in ('1','2','3'))
      or (q.position in (2,4) and left(trim(cl.name),1) in ('4','5','6')))
    and not exists(select 1 from seed.qt_draws d where d.quiz_id=q.id and d.child_id=c.id
      and (d.position=q.position or d.outcome in ('absent','correct')))
    and not exists(select 1 from seed.qt_draws d join seed.qt_quizzes prev on prev.id=d.quiz_id
      where prev.organization_id=q.organization_id and prev.ministry_group=q.ministry_group
        and prev.week_start=q.week_start-7 and d.child_id=c.id and d.outcome='correct');
$$;


-- Preserve existing draws; expand only the next shuffled effect bag.
alter table seed.qt_draws drop constraint qt_draws_effect_check;
alter table seed.qt_draws add constraint qt_draws_effect_check check (effect in ('star','sheep','treasure','balloon','rocket','flower','wave','rainbow','spinner','dice','coin','slots','yut','friends'));

create or replace function seed.qt_command(p_date date,p_teacher text,p_revision integer,p_action text,p_choice integer default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes; d seed.qt_draws; ids text[]; winner text; bag text[]; effect text; ordinal integer; correct boolean;
begin
  perform seed.qt_check_teacher(p_teacher);
  if p_revision is null or p_action is null or p_action not in ('start','draw','absent','answer','reveal','next','finish') then raise exception 'QUIZ_INVALID'; end if;
  select * into strict q from seed.qt_quizzes where service_date=p_date
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary' for update;
  -- CAS makes repeats and two-tab races harmless, including delayed retries after next.
  if q.revision<>p_revision then return seed.qt_view(q.id)||jsonb_build_object('conflict',true); end if;
  if p_action='start' and q.stage='draft' then
    if not q.roster_confirmed then raise exception 'QUIZ_ROSTER_REQUIRED'; end if;
    update seed.qt_quizzes set stage='ready',revision=revision+1 where id=q.id;
  elsif (p_action='draw' and q.stage in ('ready','wrong','exhausted')) or (p_action='absent' and q.stage='presenter') then
    if p_action='absent' then update seed.qt_draws set outcome='absent' where quiz_id=q.id and outcome='pending'; end if;
    select array_agg(child_id order by child_id) into ids from seed.qt_candidates(q.id);
    if coalesce(cardinality(ids),0)=0 then
      update seed.qt_quizzes set stage='exhausted',revision=revision+1 where id=q.id;
    else
      winner := ids[1+floor(random()*cardinality(ids))::integer];
      bag := q.effects;
      if cardinality(bag)=0 then
        loop
          select array_agg(v order by random()) into bag from unnest(array['star','sheep','treasure','balloon','rocket','flower','wave','rainbow','spinner','dice','coin','slots','yut','friends']) v;
          exit when q.last_effect is null or bag[1]<>q.last_effect;
        end loop;
      end if;
      effect := bag[1];
      select coalesce(max(d2.ordinal),0)+1 into ordinal from seed.qt_draws d2 where d2.quiz_id=q.id;
      insert into seed.qt_draws(quiz_id,organization_id,ministry_group,child_id,position,ordinal,effect)
        values(q.id,q.organization_id,q.ministry_group,winner,q.position,ordinal,effect);
      update seed.qt_quizzes set stage='presenter',effects=bag[2:],last_effect=effect,revision=revision+1 where id=q.id;
    end if;
  elsif p_action='answer' and q.stage='presenter' then
    if p_choice is null or p_choice not between 1 and 3 then raise exception 'QUIZ_INVALID'; end if;
    select * into strict d from seed.qt_draws where quiz_id=q.id and outcome='pending';
    correct := p_choice=(q.questions->(q.position-1)#>>'{ko,answer}')::integer;
    update seed.qt_draws set choice=p_choice,outcome=case when correct then 'correct' else 'wrong' end where id=d.id;
    update seed.qt_quizzes set stage=case when correct then 'revealed' else 'wrong' end,revision=revision+1 where id=q.id;
  elsif p_action='reveal' and q.stage='exhausted' then
    update seed.qt_quizzes set stage='revealed',revision=revision+1 where id=q.id;
  elsif p_action='next' and q.stage='revealed' and q.position<4 then
    update seed.qt_quizzes set stage='ready',position=position+1,revision=revision+1 where id=q.id;
  elsif p_action='finish' and q.stage='revealed' and q.position=4 then
    update seed.qt_quizzes set stage='finished',revision=revision+1 where id=q.id;
  else
    raise exception 'QUIZ_TRANSITION';
  end if;
  return seed.qt_view(q.id);
end $$;

notify pgrst,'reload schema';
create or replace function seed.qt_reset(p_date date,p_teacher text,p_revision integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes;
begin
  perform seed.qt_check_teacher(p_teacher);
  if p_date is null or p_revision is null or p_revision<1 then raise exception 'QUIZ_INVALID'; end if;
  select * into q from seed.qt_quizzes where service_date=p_date
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary' for update;
  if not found or q.revision<>p_revision then raise exception 'QUIZ_CONFLICT'; end if;
  if q.stage='draft' then return seed.qt_read(p_date,p_teacher,true); end if;
  delete from seed.qt_participants where quiz_id=q.id;
  delete from seed.qt_draws where quiz_id=q.id and organization_id=q.organization_id and ministry_group=q.ministry_group;
  update seed.qt_quizzes set roster_confirmed=false,stage='draft',position=1,revision=revision+1,effects='{}',last_effect=null where id=q.id;
  return seed.qt_read(p_date,p_teacher,true);
end $$;


