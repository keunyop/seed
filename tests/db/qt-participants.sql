begin;
insert into seed.organizations(id,slug,name) values('00000000-0000-0000-0000-000000000001','roster','Roster');
insert into seed.teachers(id,organization_id,name) values('roster-teacher','00000000-0000-0000-0000-000000000001','Teacher');
insert into seed.classes(id,organization_id,name) values('roster-class','00000000-0000-0000-0000-000000000001','1학년');
insert into seed.children(id,organization_id,class_id,name,registered_at)
select 'roster-'||n,'00000000-0000-0000-0000-000000000001','roster-class','Synthetic '||n,current_date from generate_series(1,4)n;
update seed.children set is_inactive=true where id='roster-4';
create temp table roster_original as select
 (select jsonb_agg(to_jsonb(c) order by id) from seed.children c) children,
 (select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from seed.attendance_records r) records;
set local role anon;
do $$ begin
 if has_table_privilege(current_user,'seed.qt_participants','select') then raise exception 'Anon participants'; end if;
 begin perform seed.qt_roster('2026-11-29','roster-teacher'); raise exception 'Anon roster'; exception when insufficient_privilege then null; end;
 begin perform seed.qt_set_roster('2026-11-29','roster-teacher',1,'{}'); raise exception 'Anon roster write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$
declare qs jsonb; v jsonb; qid uuid; prev uuid; later uuid; rev integer;
begin
 select jsonb_agg(jsonb_build_object('ko',jsonb_build_object('question','문제','options',jsonb_build_array('하나','둘','셋'),'answer',2,'explanation','해설'),
 'en',jsonb_build_object('question','Question','options',jsonb_build_array('one','two','three'),'answer',2,'explanation','Explanation'))) into qs from generate_series(1,4)n;
 perform seed.qt_save('2026-11-22','roster-teacher',0,qs);
 perform seed.qt_save('2026-11-29','roster-teacher',0,qs);
 perform seed.qt_save('2026-12-06','roster-teacher',0,qs);
 select id into prev from seed.qt_quizzes where service_date='2026-11-22';
 select id into qid from seed.qt_quizzes where service_date='2026-11-29';
 select id into later from seed.qt_quizzes where service_date='2026-12-06';
 insert into seed.qt_draws(quiz_id,organization_id,child_id,position,ordinal,effect,outcome,choice) values
 (prev,'00000000-0000-0000-0000-000000000001','roster-1',1,1,'star','correct',2),
 (prev,'00000000-0000-0000-0000-000000000001','roster-2',1,2,'sheep','wrong',1);
 v:=seed.qt_roster('2026-11-29','roster-teacher');
 if jsonb_array_length(v->'children')<>3 then raise exception 'Inactive roster'; end if;
 if not exists(select 1 from seed.qt_roster_rows(qid) where child_id='roster-1' and reason='previous_winner' and not selected) then raise exception 'Previous winner shown unchecked'; end if;
 if not exists(select 1 from seed.qt_roster_rows(qid) where child_id='roster-2' and reason is null and selected) then raise exception 'Previous wrong should be selected'; end if;
 if not exists(select 1 from seed.qt_roster_rows(later) where child_id='roster-1' and selected) then raise exception 'Exclusion must not carry over a skipped week'; end if;
 begin perform seed.qt_roster('2026-11-29','unknown'); raise exception 'Teacher scope'; exception when insufficient_privilege then null; end;
 begin perform seed.qt_command('2026-11-29','roster-teacher',1,'start'); raise exception 'Unconfirmed start'; exception when raise_exception then if sqlerrm<>'QUIZ_ROSTER_REQUIRED' then raise; end if; end;
 begin perform seed.qt_set_roster('2026-11-29','roster-teacher',1,array['roster-1']); raise exception 'Winner override'; exception when raise_exception then if sqlerrm<>'QUIZ_INVALID_ROSTER' then raise; end if; end;
 begin perform seed.qt_set_roster('2026-11-29','roster-teacher',1,array['other-child']); raise exception 'Foreign ID'; exception when raise_exception then if sqlerrm<>'QUIZ_INVALID_ROSTER' then raise; end if; end;
 begin perform seed.qt_set_roster('2026-11-29','roster-teacher',1,array['roster-4']); raise exception 'Inactive override'; exception when raise_exception then if sqlerrm<>'QUIZ_INVALID_ROSTER' then raise; end if; end;
 v:=seed.qt_set_roster('2026-11-29','roster-teacher',1,array['roster-2','roster-2']);
 if (select count(*) from seed.qt_participants where quiz_id=qid)<>1 then raise exception 'Duplicate membership'; end if;
 if not exists(select 1 from seed.qt_roster_rows(qid) where child_id='roster-3' and not selected and reason is null) then raise exception 'Deselection persistence'; end if;
 if not exists(select 1 from seed.qt_roster_rows(later) where child_id='roster-3' and selected) then raise exception 'Deselection leaked to next week'; end if;
 if seed.qt_roster('2026-11-29','roster-teacher')<>v then raise exception 'Reload roster'; end if;
 begin perform seed.qt_set_roster('2026-11-29','roster-teacher',1,'{}'); raise exception 'Stale roster'; exception when raise_exception then if sqlerrm<>'QUIZ_CONFLICT' then raise; end if; end;
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'start');
 begin perform seed.qt_set_roster('2026-11-29','roster-teacher',(v->>'revision')::integer,'{}'); raise exception 'Started roster edit'; exception when raise_exception then if sqlerrm<>'QUIZ_TRANSITION' then raise; end if; end;
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'draw');
 if v#>>'{presenter,id}'<>'roster-2' then raise exception 'Only selected candidate'; end if;
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'answer',1);
 if not exists(select 1 from seed.qt_roster_rows(qid) where child_id='roster-2' and selected and reason is null) then raise exception 'Wrong must remain participant'; end if;
 if exists(select 1 from seed.qt_candidates(qid)) then raise exception 'Wrong reused in same question'; end if;
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'draw');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'reveal');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'next');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'draw');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'reveal');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'next');
 if not exists(select 1 from seed.qt_candidates(qid) where child_id='roster-2') then raise exception 'Wrong excluded from later question'; end if;
 v:=seed.qt_reset('2026-11-29','roster-teacher',(v->>'revision')::integer);
 if exists(select 1 from seed.qt_participants where quiz_id=qid) or (select roster_confirmed from seed.qt_quizzes where id=qid) then raise exception 'Reset participation'; end if;
 v:=seed.qt_set_roster('2026-11-29','roster-teacher',(v->>'revision')::integer,'{}');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'start');
 v:=seed.qt_command('2026-11-29','roster-teacher',(v->>'revision')::integer,'draw');
 if v->>'stage'<>'exhausted' then raise exception 'Empty selection must not fall back to all'; end if;
 -- Existing in-progress quizzes can continue without a retroactive roster write.
 update seed.qt_quizzes set stage='ready',position=3 where id=prev;
 v:=seed.qt_command('2026-11-22','roster-teacher',1,'draw');
 if v->>'stage'<>'presenter' then raise exception 'Legacy active quiz resume'; end if;
end $$;
reset role;
do $$ begin
 if (select children from roster_original) is distinct from (select jsonb_agg(to_jsonb(c) order by id) from seed.children c)
 or (select records from roster_original) is distinct from (select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from seed.attendance_records r) then raise exception 'Official attendance changed'; end if;
end $$;
rollback;
select 'QT_PARTICIPANTS_PASSED';
