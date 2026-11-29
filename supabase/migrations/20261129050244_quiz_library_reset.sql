-- Teacher library and explicit reset. Roster/official attendance are untouched.
create function seed.qt_list(p_teacher text) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  perform seed.qt_check_teacher(p_teacher);
  return (select coalesce(jsonb_agg(jsonb_build_object('date',q.service_date,
    'stage',q.stage,'position',q.position,'revision',q.revision) order by q.service_date desc),'[]'::jsonb)
    from seed.qt_quizzes q
    where q.organization_id='00000000-0000-0000-0000-000000000001' and q.ministry_group='elementary');
end $$;

create function seed.qt_reset(p_date date,p_teacher text,p_revision integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare q seed.qt_quizzes;
begin
  perform seed.qt_check_teacher(p_teacher);
  if p_date is null or p_revision is null or p_revision<1 then raise exception 'QUIZ_INVALID'; end if;
  select * into q from seed.qt_quizzes where service_date=p_date
    and organization_id='00000000-0000-0000-0000-000000000001' and ministry_group='elementary' for update;
  if not found or q.revision<>p_revision then raise exception 'QUIZ_CONFLICT'; end if;
  if q.stage='draft' then return seed.qt_read(p_date,p_teacher,true); end if;
  delete from seed.qt_draws where quiz_id=q.id and organization_id=q.organization_id and ministry_group=q.ministry_group;
  update seed.qt_quizzes set stage='draft',position=1,revision=revision+1,effects='{}',last_effect=null where id=q.id;
  return seed.qt_read(p_date,p_teacher,true);
end $$;

revoke all on function seed.qt_list(text),seed.qt_reset(date,text,integer) from public,anon,authenticated;
grant execute on function seed.qt_list(text),seed.qt_reset(date,text,integer) to service_role;
grant delete on seed.qt_draws to service_role;
notify pgrst,'reload schema';
