-- All rows are synthetic and this transaction is rolled back.
begin;

create temporary table test_dates as
select today, today - ((extract(dow from today)::integer + 6) % 7) - 1 as last_sunday
from (
  select (current_timestamp at time zone 'America/Vancouver')::date as today
) d;
grant select on test_dates to anon, authenticated;

create function pg_temp.assert_true(actual boolean, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from true then
    raise exception 'FAILED: %', label;
  end if;
end;
$$;

create function pg_temp.assert_state(target text, expected_status boolean, expected_weeks integer)
returns void language plpgsql as $$
declare actual record;
begin
  select * into strict actual from public.get_child_long_absence_states(target);
  perform pg_temp.assert_true(actual.is_long_term_absent = expected_status, target || ': status');
  perform pg_temp.assert_true(actual.consecutive_absence_weeks = expected_weeks, target || ': weeks');
  perform pg_temp.assert_true(
    actual.as_of_date = (current_timestamp at time zone 'America/Vancouver')::date,
    target || ': organization calendar date'
  );
end;
$$;

insert into public.organizations(id, slug, name, timezone)
values ('00000000-0000-0000-0000-000000000002'::uuid, 'other', 'Other test organization', 'UTC');

insert into public.children (id, organization_id, ministry_group, name, registered_at)
select fixtures.id, '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', fixtures.id, d.last_sunday - fixtures.days
from test_dates d cross join (values
  ('seven', 42), ('eight', 49), ('middle', 49), ('non_sunday', 49),
  ('future_presence', 49), ('manual', 49), ('existing_present', 49),
  ('old_replay', 49), ('matured_presence', 49), ('registration_after_sunday', 48)
) fixtures(id, days);

insert into public.children (id, organization_id, ministry_group, name, registered_at)
select 'recent', '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', 'recent', today from test_dates
union all
select 'future_registration', '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', 'future', today + 30 from test_dates;

insert into public.children (id, organization_id, ministry_group, name, created_at)
select 'created_fallback', '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', 'fallback',
  (last_sunday - 49 + time '12:00') at time zone 'America/Vancouver'
from test_dates;

insert into public.children (id, organization_id, ministry_group, name, registered_at, is_active)
select 'inactive', '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', 'inactive', last_sunday - 100, false from test_dates
union all
select 'awana_child', '00000000-0000-0000-0000-000000000001'::uuid, 'awana', 'awana', last_sunday - 100, true from test_dates
union all
select 'other_child', '00000000-0000-0000-0000-000000000002'::uuid, 'elementary', 'other', last_sunday - 100, true from test_dates;

insert into public.attendance_sessions (organization_id, ministry_group, session_date)
select '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', calendar.date
from test_dates d cross join lateral (values
  (d.last_sunday - 28), (d.last_sunday - 1), (d.last_sunday), (d.today), (d.today + 7)
) calendar(date);

set role anon;

-- No records exist: completed calendar Sundays, registration inclusive.
select pg_temp.assert_state('seven', false, 7);
select pg_temp.assert_state('eight', true, 8);
select pg_temp.assert_state('registration_after_sunday', false, 7);
select pg_temp.assert_state('recent', false, 0);
select pg_temp.assert_state('future_registration', false, 0);
select pg_temp.assert_state('created_fallback', true, 8);
select pg_temp.assert_true(
  not exists (select 1 from public.children where long_absence_manual),
  'automatic reads do not persist manual status'
);

-- Historical presence resets the current streak; an undo restores it.
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'middle', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.last_sunday - 28;
select pg_temp.assert_state('middle', false, 4);
update public.attendance_records set status = 'absent' where child_id = 'middle';
select pg_temp.assert_state('middle', true, 8);
update public.attendance_records set status = null, qt_completed = true where child_id = 'middle';
select pg_temp.assert_state('middle', true, 8);

-- Any real attendance date can reset the counter, not just a Sunday.
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'non_sunday', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.last_sunday - 1;
select pg_temp.assert_state('non_sunday', false, 1);

-- Future attendance must not affect the current status.
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'future_presence', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.today + 7;
select pg_temp.assert_state('future_presence', true, 8);

-- Manual uncheck starts at zero and remains clear on a subsequent read.
select * from public.set_child_long_absence('manual', false);
select pg_temp.assert_state('manual', false, 0);
select pg_temp.assert_true(
  (select c.long_absence_reset_on = d.today from public.children c, test_dates d where c.id = 'manual'),
  'manual uncheck stores local today'
);
select * from public.set_child_long_absence('manual', true);
select pg_temp.assert_state('manual', true, 0);
select pg_temp.assert_true(
  (select c.long_absence_reset_on = d.today from public.children c, test_dates d where c.id = 'manual'),
  'manual check preserves prior counter reset'
);
select * from public.set_child_long_absence('manual', false);
select pg_temp.assert_state('manual', false, 0);

-- Reset dates are exclusive: a reset on last Sunday excludes that Sunday.
update public.children c set long_absence_reset_on = d.last_sunday from test_dates d where c.id = 'manual';
select pg_temp.assert_state('manual', false, 0);
update public.children c set long_absence_reset_on = d.last_sunday - 49 from test_dates d where c.id = 'manual';
select pg_temp.assert_state('manual', false, 7);

-- Manual status can be checked after a preexisting same-day attendance.
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'existing_present', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.today;
select * from public.set_child_long_absence('existing_present', true);
select pg_temp.assert_state('existing_present', true, 0);
update public.attendance_records set qt_completed = true, note = 'Test note' where child_id = 'existing_present';
select pg_temp.assert_state('existing_present', true, 0);
update public.attendance_records set status = 'present' where child_id = 'existing_present';
select pg_temp.assert_state('existing_present', true, 0);
update public.attendance_records set status = 'absent' where child_id = 'existing_present';
select pg_temp.assert_state('existing_present', true, 8);
update public.attendance_records set status = 'present' where child_id = 'existing_present';
select pg_temp.assert_state('existing_present', false, 0);
select pg_temp.assert_true(
  (select not long_absence_manual and long_absence_marked_on is null and long_absence_reset_on is null
   from public.children where id = 'existing_present'),
  'present transition clears manual only, without creating a reset date'
);
update public.attendance_records set status = 'absent' where child_id = 'existing_present';
select pg_temp.assert_state('existing_present', true, 8);

-- Replayed old present records must not clear a later manual decision.
select * from public.set_child_long_absence('old_replay', true);
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'old_replay', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.last_sunday - 28;
select pg_temp.assert_state('old_replay', true, 4);
delete from public.attendance_records where child_id = 'old_replay';
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'old_replay', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.last_sunday - 28;
select pg_temp.assert_state('old_replay', true, 4);
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'old_replay', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.today + 7;
select pg_temp.assert_state('old_replay', true, 4);

-- A stored future presence becomes effective when its date arrives, even if
-- no write fires a trigger at that time. Reproduce the resulting saved state.
insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status)
select s.organization_id, s.ministry_group, s.id, 'matured_presence', 'present'
from public.attendance_sessions s, test_dates d where s.session_date = d.today;
update public.children c
set long_absence_manual = true, long_absence_marked_on = d.today - 1
from test_dates d where c.id = 'matured_presence';
select pg_temp.assert_state('matured_presence', false, 0);

-- Stale profile payloads omit these fields and preserve manual status.
insert into public.children (id, organization_id, ministry_group, name)
values ('old_replay', '00000000-0000-0000-0000-000000000001'::uuid, 'elementary', 'Updated profile')
on conflict (id) do update set name = excluded.name;
select pg_temp.assert_state('old_replay', true, 4);

-- Scope and permissions apply to direct calls and direct table writes.
select pg_temp.assert_true(
  not exists (
    select 1 from public.get_child_long_absence_states()
    where child_id in ('inactive', 'awana_child', 'other_child')
  ), 'read RPC excludes inactive children, AWANA and other organizations'
);
select pg_temp.assert_true(
  not exists (select 1 from public.children where id = 'other_child'),
  'other organization children remain hidden by RLS'
);

do $$
begin
  begin
    perform public.set_child_long_absence('awana_child', true);
    raise exception 'AWANA RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_long_absence('other_child', true);
    raise exception 'Other organization RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_long_absence('inactive', true);
    raise exception 'Inactive child RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_long_absence('missing', true);
    raise exception 'Missing child RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_long_absence('manual', null);
    raise exception 'Null status unexpectedly allowed';
  exception when invalid_parameter_value then null;
  end;
  begin
    update public.children
    set long_absence_manual = true, long_absence_marked_on = current_date
    where id = 'awana_child';
    raise exception 'Direct AWANA long absence unexpectedly allowed';
  exception when check_violation then null;
  end;
  begin
    insert into public.children(id, organization_id, ministry_group, name)
    values ('forbidden', '00000000-0000-0000-0000-000000000002'::uuid, 'elementary', 'forbidden');
    raise exception 'Other organization insert unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.attendance_records(organization_id, ministry_group, session_id, child_id, status)
    select s.organization_id, s.ministry_group, s.id, 'awana_child', 'present'
    from public.attendance_sessions s, test_dates d where s.session_date = d.today;
    raise exception 'Cross-group attendance unexpectedly allowed';
  exception when foreign_key_violation then null;
  end;
end;
$$;

set role authenticated;
select pg_temp.assert_state('seven', false, 7);
select * from public.set_child_long_absence('seven', true);
select pg_temp.assert_state('seven', true, 7);

set role untrusted;
do $$
begin
  begin
    perform public.get_child_long_absence_states();
    raise exception 'Untrusted read RPC unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_child_long_absence('seven', false);
    raise exception 'Untrusted write RPC unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
select pg_temp.assert_true(
  not exists (
    select 1 from pg_proc
    where proname in ('get_child_long_absence_states', 'set_child_long_absence', 'clear_child_manual_long_absence_on_attendance')
      and prosecdef
  ), 'all long absence functions retain invoker permissions'
);
select pg_temp.assert_true(
  (select not long_absence_manual from public.children where id = 'other_child'),
  'forbidden writes did not mutate the other organization'
);
select 'LONG_ABSENCE_SQL_TESTS_PASSED';
rollback;