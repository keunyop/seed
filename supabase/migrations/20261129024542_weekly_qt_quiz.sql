-- Additive only: the roster and official attendance remain the source of truth.
-- Quiz RPCs are server-only. No anon/authenticated table or function access.
create table seed.qt_quizzes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references seed.organizations(id),
  ministry_group text not null default 'elementary' check (ministry_group = 'elementary'),
  service_date date not null,
  week_start date generated always as (service_date - extract(dow from service_date)::integer) stored,
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) = 4),
  stage text not null default 'draft' check (stage in ('draft','ready','presenter','wrong','exhausted','revealed','finished')),
  position integer not null default 1 check (position between 1 and 4),
  revision integer not null default 1 check (revision > 0),
  effects text[] not null default '{}',
  last_effect text,
  created_at timestamptz not null default now(),
  unique (organization_id, ministry_group, week_start),
  unique (id, organization_id, ministry_group)
);
create table seed.qt_draws (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null,
  organization_id uuid not null,
  ministry_group text not null default 'elementary' check (ministry_group = 'elementary'),
  child_id text not null,
  position integer not null check (position between 1 and 4),
  ordinal integer not null,
  effect text not null check (effect in ('star','sheep','treasure','balloon')),
  outcome text not null default 'pending' check (outcome in ('pending','absent','wrong','correct')),
  choice integer check (choice between 1 and 3),
  created_at timestamptz not null default now(),
  foreign key (quiz_id,organization_id,ministry_group) references seed.qt_quizzes(id,organization_id,ministry_group),
  foreign key (child_id,organization_id,ministry_group) references seed.children(id,organization_id,ministry_group),
  unique (quiz_id,position,child_id),
  unique (quiz_id,ordinal)
);
create unique index qt_one_pending on seed.qt_draws(quiz_id) where outcome='pending';
create unique index qt_one_correct_per_question on seed.qt_draws(quiz_id,position) where outcome='correct';
create unique index qt_one_correct_per_child on seed.qt_draws(quiz_id,child_id) where outcome='correct';
create index qt_winners on seed.qt_draws(organization_id,quiz_id,child_id) where outcome='correct';
create index qt_draw_child on seed.qt_draws(child_id,organization_id,ministry_group);

alter table seed.qt_quizzes enable row level security;
alter table seed.qt_draws enable row level security;
revoke all on seed.qt_quizzes, seed.qt_draws from public, anon, authenticated;
grant usage on schema seed to service_role;
grant select on seed.teachers, seed.children, seed.classes, seed.organizations, seed.attendance_sessions, seed.attendance_records to service_role;
grant execute on function seed.get_child_long_absence_states(text) to service_role;
grant select, insert, update on seed.qt_quizzes, seed.qt_draws to service_role;
create policy qt_server_quizzes on seed.qt_quizzes to service_role
  using (organization_id='00000000-0000-0000-0000-000000000001')
  with check (organization_id='00000000-0000-0000-0000-000000000001');
create policy qt_server_draws on seed.qt_draws to service_role
  using (organization_id='00000000-0000-0000-0000-000000000001')
  with check (organization_id='00000000-0000-0000-0000-000000000001');

create function seed.qt_check_teacher(p_teacher text) returns void
language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from seed.teachers where id=p_teacher and is_active
    and ministry_group='elementary' and organization_id='00000000-0000-0000-0000-000000000001') then
    raise exception 'QUIZ_FORBIDDEN' using errcode='42501';
  end if;
end $$;

create function seed.qt_view(p_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes; d seed.qt_draws; question jsonb; result jsonb;
begin
  select * into strict q from seed.qt_quizzes where id=p_id and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary';
  question := q.questions -> (q.position-1);
  result := jsonb_build_object('date',q.service_date,'revision',q.revision,'position',q.position,'stage',q.stage);
  if q.stage not in ('draft','finished') then
    result := result || jsonb_build_object('question',jsonb_build_object(
      'ko',jsonb_build_object('question',question#>'{ko,question}','options',question#>'{ko,options}'),
      'en',jsonb_build_object('question',question#>'{en,question}','options',question#>'{en,options}')));
    select * into d from seed.qt_draws where quiz_id=q.id and position=q.position order by ordinal desc limit 1;
    if found then
      result := result || jsonb_build_object('presenter',jsonb_build_object('id',d.child_id,'name',
        (select name from seed.children where id=d.child_id and organization_id=q.organization_id and ministry_group=q.ministry_group)),
        'draw',jsonb_build_object('id',d.id,'effect',d.effect));
      if d.choice is not null then result := result || jsonb_build_object('choice',d.choice,'correct',d.outcome='correct'); end if;
    end if;
    if q.stage='revealed' then
      result := result || jsonb_build_object('solution',jsonb_build_object('answer',question#>'{ko,answer}',
        'ko',question#>'{ko,explanation}','en',question#>'{en,explanation}'));
    end if;
  end if;
  return result;
end $$;

create function seed.qt_read(p_date date,p_teacher text,p_edit boolean default false) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes;
begin
  perform seed.qt_check_teacher(p_teacher);
  select * into q from seed.qt_quizzes where service_date=p_date
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary';
  if not found then return null; end if;
  if p_edit then return jsonb_build_object('date',q.service_date,'revision',q.revision,'stage',q.stage,'questions',q.questions); end if;
  return seed.qt_view(q.id);
end $$;

create function seed.qt_save(p_date date,p_teacher text,p_revision integer,p_questions jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes; item jsonb; lang text; entry jsonb;
begin
  perform seed.qt_check_teacher(p_teacher);
  if p_date is null or p_revision is null or p_revision<0 or p_questions is null
     or jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)<>4 then raise exception 'QUIZ_INVALID'; end if;
  for item in select value from jsonb_array_elements(p_questions) loop
    foreach lang in array array['ko','en'] loop
      entry := item -> lang;
      if entry is null or coalesce(length(trim(entry->>'question')),0) not between 1 and 1500
        or coalesce(length(trim(entry->>'explanation')),0) not between 1 and 8000
        or coalesce(entry->>'answer','') not in ('1','2','3')
        or jsonb_typeof(entry->'options') is distinct from 'array' then raise exception 'QUIZ_INVALID'; end if;
      if jsonb_array_length(entry->'options')<>3 or exists(select 1 from jsonb_array_elements_text(entry->'options') v
        where coalesce(length(trim(v)),0) not between 1 and 1000) then raise exception 'QUIZ_INVALID'; end if;
    end loop;
    if item#>>'{ko,answer}' is distinct from item#>>'{en,answer}' then raise exception 'QUIZ_INVALID'; end if;
  end loop;
  -- Also serializes creation: two saves cannot both create this calendar week.
  perform pg_advisory_xact_lock(hashtextextended('seed.qt:'||(p_date-extract(dow from p_date)::integer)::text,0));
  select * into q from seed.qt_quizzes where week_start=p_date-extract(dow from p_date)::integer
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary' for update;
  if found then
    if q.service_date<>p_date or q.revision<>p_revision or q.stage<>'draft' then raise exception 'QUIZ_CONFLICT'; end if;
    update seed.qt_quizzes set questions=p_questions,revision=revision+1 where id=q.id returning * into q;
  else
    if p_revision<>0 then raise exception 'QUIZ_CONFLICT'; end if;
    insert into seed.qt_quizzes(organization_id,service_date,questions) values
      ('00000000-0000-0000-0000-000000000001',p_date,p_questions) returning * into q;
  end if;
  return seed.qt_read(p_date,p_teacher,true);
end $$;

create function seed.qt_candidates(p_id uuid) returns table(child_id text)
language sql stable security invoker set search_path='' as $$
  select c.id from seed.qt_quizzes q
  join seed.children c on c.organization_id=q.organization_id and c.ministry_group=q.ministry_group
  join seed.classes cl on cl.id=c.class_id and cl.organization_id=c.organization_id and cl.ministry_group=c.ministry_group
  join seed.get_child_long_absence_states(null) la on la.child_id=c.id
  where q.id=p_id and q.organization_id='00000000-0000-0000-0000-000000000001' and q.ministry_group='elementary'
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

create function seed.qt_command(p_date date,p_teacher text,p_revision integer,p_action text,p_choice integer default null) returns jsonb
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
          select array_agg(v order by random()) into bag from unnest(array['star','sheep','treasure','balloon']) v;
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

revoke all on function seed.qt_check_teacher(text),seed.qt_view(uuid),seed.qt_read(date,text,boolean),
  seed.qt_save(date,text,integer,jsonb),seed.qt_candidates(uuid),seed.qt_command(date,text,integer,text,integer) from public,anon,authenticated;
grant execute on function seed.qt_check_teacher(text),seed.qt_view(uuid),seed.qt_read(date,text,boolean),
  seed.qt_save(date,text,integer,jsonb),seed.qt_candidates(uuid),seed.qt_command(date,text,integer,text,integer) to service_role;
notify pgrst,'reload schema';
