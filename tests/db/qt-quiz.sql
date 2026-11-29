begin;
insert into seed.organizations(id,slug,name,timezone) values
 ('00000000-0000-0000-0000-000000000001','quiz-test','Synthetic church','America/Vancouver'),
 ('10000000-0000-0000-0000-000000000001','quiz-other','Other church','Asia/Seoul');
insert into seed.teachers(id,organization_id,ministry_group,name,is_active) values
 ('qt-teacher','00000000-0000-0000-0000-000000000001','elementary','Synthetic teacher',true),
 ('qt-awana','00000000-0000-0000-0000-000000000001','awana','Other ministry',true),
 ('qt-disabled','00000000-0000-0000-0000-000000000001','elementary','Inactive teacher',false),
 ('qt-other','10000000-0000-0000-0000-000000000001','elementary','Other teacher',true);
insert into seed.classes(id,organization_id,ministry_group,name)
 select 'qt-grade-'||n,'00000000-0000-0000-0000-000000000001','elementary',n||'학년' from generate_series(1,6) n;
insert into seed.children(id,organization_id,ministry_group,class_id,name,registered_at)
 select 'qt-child-'||n,'00000000-0000-0000-0000-000000000001','elementary','qt-grade-'||n,'Synthetic '||n,current_date from generate_series(1,6) n;
insert into seed.children(id,organization_id,ministry_group,class_id,name,is_active,is_inactive,long_absence_manual,long_absence_marked_on,registered_at) values
 ('qt-inactive','00000000-0000-0000-0000-000000000001','elementary','qt-grade-1','Inactive',true,true,false,null,current_date),
 ('qt-archived','00000000-0000-0000-0000-000000000001','elementary','qt-grade-1','Archived',false,false,false,null,current_date),
 ('qt-absent','00000000-0000-0000-0000-000000000001','elementary','qt-grade-1','Long absence',true,false,true,current_date,current_date),
 ('qt-auto-absent','00000000-0000-0000-0000-000000000001','elementary','qt-grade-1','Automatic absence',true,false,false,null,current_date-100),
 ('qt-no-grade','00000000-0000-0000-0000-000000000001','elementary',null,'No grade',true,false,false,null,current_date),
 ('qt-other-child','10000000-0000-0000-0000-000000000001','elementary',null,'Other child',true,false,false,null,current_date),
 ('qt-awana-child','00000000-0000-0000-0000-000000000001','awana',null,'Awana',true,false,false,null,current_date);
create temp table qt_original as select
 (select coalesce(jsonb_agg(to_jsonb(c) order by id),'[]') from seed.children c) children,
 (select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from seed.attendance_records r) records,
 (select coalesce(jsonb_agg(to_jsonb(s) order by id),'[]') from seed.attendance_sessions s) sessions;

set local role anon;
do $$ begin
 if has_table_privilege(current_user,'seed.qt_quizzes','select') or has_table_privilege(current_user,'seed.qt_draws','insert') then raise exception 'Anon quiz privileges'; end if;
 begin perform seed.qt_read('2026-11-29','qt-teacher',true); raise exception 'Anon RPC'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform seed.qt_command('2026-11-29','qt-teacher',1,'start'); raise exception 'Authenticated bypass'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$
declare qs jsonb; v jsonb; qid uuid; drawn text; absent_id text; wrong_id text; winner_id text; effects text[]; rev integer; count_before integer; q2 uuid; q3 uuid; t text;
begin
 select jsonb_agg(jsonb_build_object('ko',jsonb_build_object('question','한국어 '||n,'options',jsonb_build_array('하나','둘','셋'),'answer',(array[2,3,1,2])[n],'explanation',E'해설\n구절'),
 'en',jsonb_build_object('question','English '||n,'options',jsonb_build_array('one','two','three'),'answer',(array[2,3,1,2])[n],'explanation',E'Explanation\nScripture'))) into qs from generate_series(1,4) n;
 foreach t in array array['qt-other','qt-awana','qt-disabled','invented'] loop
   begin perform seed.qt_save('2026-11-29',t,0,qs); raise exception 'Teacher boundary'; exception when insufficient_privilege then null; end;
 end loop;
 v:=seed.qt_save('2026-11-29','qt-teacher',0,qs);
 select id into qid from seed.qt_quizzes where service_date='2026-11-29';
 if (select count(*) from seed.qt_roster_rows(qid))<>6 then raise exception 'Roster grade/inactive/long absence/organization scope'; end if;
 if (select array_agg(child_id order by child_id) from seed.qt_candidates(qid)) <> array['qt-child-1','qt-child-2','qt-child-3'] then raise exception 'Candidate scope/unmarked inclusion'; end if;
 begin perform seed.qt_save('2026-11-30','qt-teacher',0,qs); raise exception 'Duplicate calendar week'; exception when raise_exception then if sqlerrm<>'QUIZ_CONFLICT' then raise; end if; end;
 v:=seed.qt_set_roster('2026-11-29','qt-teacher',1,array(select child_id from seed.qt_roster_rows(qid) where reason is null));
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'start');
 if v->>'stage'<>'ready' or v->'question'->'ko' ? 'answer' or v ? 'solution' then raise exception 'Solution leaked'; end if;
 rev:=(v->>'revision')::integer;
 v:=seed.qt_command('2026-11-29','qt-teacher',rev,'draw');
 absent_id:=v#>>'{presenter,id}'; effects:=array[v#>>'{draw,effect}'];
 if seed.qt_command('2026-11-29','qt-teacher',rev,'draw')#>>'{presenter,id}'<>absent_id then raise exception 'Double draw'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'absent');
 if v#>>'{presenter,id}'=absent_id then raise exception 'Absent redrawn'; end if;
 wrong_id:=v#>>'{presenter,id}'; effects:=effects||array[v#>>'{draw,effect}'];
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'answer',1);
 if v->>'stage'<>'wrong' or v ? 'solution' then raise exception 'Wrong reveals answer'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'draw');
 winner_id:=v#>>'{presenter,id}'; effects:=effects||array[v#>>'{draw,effect}'];
 if winner_id in (absent_id,wrong_id) then raise exception 'Used candidate redrawn'; end if;
 rev:=(v->>'revision')::integer;
 v:=seed.qt_command('2026-11-29','qt-teacher',rev,'answer',2);
 perform seed.qt_command('2026-11-29','qt-teacher',rev,'answer',1);
 if (select count(*) from seed.qt_draws where quiz_id=qid and outcome='correct')<>1 or v#>>'{solution,answer}'<>'2' then raise exception 'Double grading'; end if;
 begin perform seed.qt_save('2026-11-29','qt-teacher',(v->>'revision')::integer,qs); raise exception 'Started edit'; exception when raise_exception then if sqlerrm<>'QUIZ_CONFLICT' then raise; end if; end;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'next');
 if (select count(*) from seed.qt_candidates(qid))<>3 then raise exception 'Upper grade pool'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'draw');
 effects:=effects||array[v#>>'{draw,effect}'];
 if (select count(distinct e) from unnest(effects) e)<>4 then raise exception 'First four effects repeat'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'answer',3);
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'next');
 if (select array_agg(child_id) from seed.qt_candidates(qid))<>array[wrong_id] then raise exception 'One remaining candidate / current winners / absent'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'draw');
 if v#>>'{presenter,id}'<>wrong_id or v#>>'{draw,effect}'=effects[4] then raise exception 'One candidate or effect cycle boundary'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'answer',2);
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'draw');
 if v->>'stage'<>'exhausted' then raise exception 'Zero candidates'; end if;
 select count(*) into count_before from seed.qt_draws where outcome='correct';
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'reveal');
 if (select count(*) from seed.qt_draws where outcome='correct')<>count_before then raise exception 'Reveal awarded winner'; end if;
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'next');
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'draw');
 v:=seed.qt_command('2026-11-29','qt-teacher',(v->>'revision')::integer,'answer',2);
 rev:=(v->>'revision')::integer;
 v:=seed.qt_command('2026-11-29','qt-teacher',rev,'finish');
 if v->>'stage'<>'finished' then raise exception 'Four question flow'; end if;
 if seed.qt_read('2026-11-29','qt-teacher',false)<>v then raise exception 'Reload resume'; end if;
 perform seed.qt_command('2026-11-29','qt-teacher',rev,'finish');
 perform seed.qt_save('2026-12-06','qt-teacher',0,qs);
 select id into q2 from seed.qt_quizzes where service_date='2026-12-06';
 if exists(select 1 from seed.qt_candidates(q2) where child_id=winner_id) then raise exception 'Next week winner not excluded'; end if;
 if (select count(*) from seed.qt_candidates(q2) where child_id in (absent_id,wrong_id))<>2 then raise exception 'Wrong/absent excluded next week'; end if;
 perform seed.qt_save('2026-12-13','qt-teacher',0,qs);
 select id into q3 from seed.qt_quizzes where service_date='2026-12-13';
 if (select count(*) from seed.qt_candidates(q3))<>3 then raise exception 'Winner failed to return after skipped week'; end if;
end $$;
reset role;
do $$ begin
 if (select children from qt_original) is distinct from (select coalesce(jsonb_agg(to_jsonb(c) order by id),'[]') from seed.children c)
 or (select records from qt_original) is distinct from (select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from seed.attendance_records r)
 or (select sessions from qt_original) is distinct from (select coalesce(jsonb_agg(to_jsonb(s) order by id),'[]') from seed.attendance_sessions s)
 then raise exception 'Official attendance or roster changed'; end if;
end $$;
rollback;
select 'QT_QUIZ_SQL_TESTS_PASSED';
