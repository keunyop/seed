begin;
insert into seed.organizations(id,slug,name) values
 ('00000000-0000-0000-0000-000000000001','library-test','Synthetic church'),
 ('10000000-0000-0000-0000-000000000001','library-other','Other church');
insert into seed.teachers(id,organization_id,ministry_group,name,is_active) values
 ('lib-teacher','00000000-0000-0000-0000-000000000001','elementary','Teacher',true),
 ('lib-other','10000000-0000-0000-0000-000000000001','elementary','Other',true),
 ('lib-awana','00000000-0000-0000-0000-000000000001','awana','Awana',true),
 ('lib-inactive','00000000-0000-0000-0000-000000000001','elementary','Inactive',false);
insert into seed.classes(id,organization_id,name) values
 ('lib-lower','00000000-0000-0000-0000-000000000001','1학년'),
 ('lib-upper','00000000-0000-0000-0000-000000000001','4학년');
insert into seed.children(id,organization_id,class_id,name,registered_at)
 select 'lib-'||n,'00000000-0000-0000-0000-000000000001',case when n<3 then 'lib-lower' else 'lib-upper' end,'Synthetic',current_date from generate_series(1,4)n;
create temp table lib_original as select
 (select coalesce(jsonb_agg(to_jsonb(c) order by id),'[]') from seed.children c) children,
 (select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from seed.attendance_records r) records;
set local role anon;
do $$ begin
 begin perform seed.qt_list('lib-teacher'); raise exception 'Anon list'; exception when insufficient_privilege then null; end;
 begin perform seed.qt_reset('2026-11-29','lib-teacher',1); raise exception 'Anon reset'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform seed.qt_reset('2026-11-29','lib-teacher',1); raise exception 'Authenticated reset'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$
declare qs jsonb; v jsonb; qid uuid; next_id uuid; rev integer; question_number integer; t text; listed jsonb;
begin
 if seed.qt_list('lib-teacher')<>'[]'::jsonb then raise exception 'Empty list'; end if;
 select jsonb_agg(jsonb_build_object('ko',jsonb_build_object('question','문제 '||n,'options',jsonb_build_array('하나','둘','셋'),'answer',2,'explanation',E'해설\n말씀'),
 'en',jsonb_build_object('question','Question '||n,'options',jsonb_build_array('one','two','three'),'answer',2,'explanation',E'Explanation\nScripture'))) into qs from generate_series(1,4)n;
 v:=seed.qt_save('2026-11-29','lib-teacher',0,qs);
 perform seed.qt_save('2026-12-06','lib-teacher',0,qs);
 insert into seed.qt_quizzes(organization_id,service_date,questions) values('10000000-0000-0000-0000-000000000001','2026-11-29',qs);
 select id into qid from seed.qt_quizzes where organization_id='00000000-0000-0000-0000-000000000001' and service_date='2026-11-29';
 select id into next_id from seed.qt_quizzes where organization_id='00000000-0000-0000-0000-000000000001' and service_date='2026-12-06';
 listed:=seed.qt_list('lib-teacher');
 if jsonb_array_length(listed)<>2 or listed#>>'{0,date}'<>'2026-12-06' or (listed->0) ? 'questions' then raise exception 'Scoped metadata/date order'; end if;
 foreach t in array array['lib-other','lib-awana','lib-inactive','unknown'] loop
   begin perform seed.qt_list(t); raise exception 'Teacher list scope'; exception when insufficient_privilege then null; end;
   begin perform seed.qt_reset('2026-11-29',t,1); raise exception 'Teacher reset scope'; exception when insufficient_privilege then null; end;
 end loop;
 v:=seed.qt_set_roster('2026-11-29','lib-teacher',1,array(select child_id from seed.qt_roster_rows(qid) where reason is null));
 v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'start');
 for question_number in 1..4 loop
   v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'draw');
   v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'answer',2);
   v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,case when question_number=4 then 'finish' else 'next' end);
 end loop;
 if v->>'stage'<>'finished' or (select count(*) from seed.qt_candidates(next_id))<>0 then raise exception 'Finished/winners setup'; end if;
 rev:=(v->>'revision')::integer;
 v:=seed.qt_reset('2026-11-29','lib-teacher',rev);
 if v->>'stage'<>'draft' or (v->>'revision')::integer<>rev+1 or v->'questions'<>qs then raise exception 'Finished reset/monotonic revision/questions'; end if;
 if exists(select 1 from seed.qt_draws where quiz_id=qid) or (select count(*) from seed.qt_candidates(next_id))<>2 then raise exception 'Reset correct history/next week'; end if;
 if (select position<>1 or cardinality(effects)<>0 or last_effect is not null from seed.qt_quizzes where id=qid) then raise exception 'Reset position/effect bag'; end if;
 begin perform seed.qt_reset('2026-11-29','lib-teacher',rev); raise exception 'Stale reset'; exception when raise_exception then if sqlerrm<>'QUIZ_CONFLICT' then raise; end if; end;
 -- A late answer from the old presenter cannot change the newly reset quiz.
 if not (seed.qt_command('2026-11-29','lib-teacher',rev,'answer',2)->>'conflict')::boolean then raise exception 'Stale answer'; end if;
 v:=seed.qt_set_roster('2026-11-29','lib-teacher',rev+1,array(select child_id from seed.qt_roster_rows(qid) where reason is null));
 v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'start');
 v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'draw');
 v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'absent');
 v:=seed.qt_command('2026-11-29','lib-teacher',(v->>'revision')::integer,'answer',1);
 v:=seed.qt_reset('2026-11-29','lib-teacher',(v->>'revision')::integer);
 if v->>'stage'<>'draft' or exists(select 1 from seed.qt_draws where quiz_id=qid) then raise exception 'In-progress reset'; end if;
 if (select count(*) from seed.qt_candidates(qid))<>2 then raise exception 'Absent/wrong eligibility restored'; end if;
 if (select revision from seed.qt_quizzes where id=next_id)<>1 or (select count(*) from seed.qt_quizzes)<>3 then raise exception 'Other quizzes changed'; end if;
end $$;
reset role;
do $$ begin
 if (select children from lib_original) is distinct from (select jsonb_agg(to_jsonb(c) order by id) from seed.children c)
 or (select records from lib_original) is distinct from (select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from seed.attendance_records r) then raise exception 'Official roster/attendance changed'; end if;
end $$;
rollback;
select 'QT_LIBRARY_SQL_TESTS_PASSED';
