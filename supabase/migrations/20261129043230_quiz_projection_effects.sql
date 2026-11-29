-- Preserve existing draws; expand only the next shuffled effect bag.
alter table seed.qt_draws drop constraint qt_draws_effect_check;
alter table seed.qt_draws add constraint qt_draws_effect_check check (effect in ('star','sheep','treasure','balloon','rocket','flower','wave','rainbow'));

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
          select array_agg(v order by random()) into bag from unnest(array['star','sheep','treasure','balloon','rocket','flower','wave','rainbow']) v;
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
