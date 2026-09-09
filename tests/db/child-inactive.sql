-- This script is executed only inside the disposable local PostgreSQL cluster.
begin;

create temporary table test_dates as
select today, today - ((extract(dow from today)::integer + 6) % 7) - 1 as last_sunday
from (select (current_timestamp at time zone 'America/Vancouver')::date as today) d;
grant select on test_dates to anon, authenticated;

create function pg_temp.assert_true(actual boolean, label text)
returns void language plpgsql as $$
begin
  if actual is distinct from true then raise exception 'FAILED: %', label; end if;
end;
$$;

insert into public.organizations(id, slug, name, timezone)
values ('00000000-0000-0000-0000-000000000002', 'other-test', 'Other organization', 'UTC');

insert into public.children (
  id, organization_id, ministry_group, name, registered_at,
  long_absence_manual, long_absence_marked_on, long_absence_reset_on, notes
)
select 'inactive_status_child', '00000000-0000-0000-0000-000000000001', 'elementary',
  'Inactive status child', last_sunday - 70, true, today, last_sunday - 63, 'Keep this profile note'
from test_dates;

insert into public.children (id, organization_id, ministry_group, name, registered_at, is_active)
values
  ('inactive_awana', '00000000-0000-0000-0000-000000000001', 'awana', 'AWANA child', null, true),
  ('inactive_other', '00000000-0000-0000-0000-000000000002', 'elementary', 'Other child', null, true),
  ('inactive_archived', '00000000-0000-0000-0000-000000000001', 'elementary', 'Archived child', null, false);

insert into public.attendance_sessions (organization_id, ministry_group, session_date)
select '00000000-0000-0000-0000-000000000001', 'elementary', today from test_dates;

insert into public.attendance_records (organization_id, ministry_group, session_id, child_id, status, qt_completed, note)
select s.organization_id, s.ministry_group, s.id, 'inactive_status_child', 'absent', true, 'Keep attendance note'
from public.attendance_sessions s, test_dates d where s.session_date = d.today;

create temporary table original_status_child as
select to_jsonb(c) - array['is_inactive', 'updated_at'] as payload
from public.children c where c.id = 'inactive_status_child';
create temporary table original_absence_state as
select to_jsonb(s) as payload from public.get_child_long_absence_states('inactive_status_child') s;
create temporary table original_attendance_record as
select to_jsonb(r) as payload from public.attendance_records r where r.child_id = 'inactive_status_child';
grant select on original_status_child, original_absence_state, original_attendance_record to anon, authenticated;

set role anon;
select pg_temp.assert_true(
  (select not is_inactive from public.children where id = 'inactive_status_child'),
  'new children start without the inactive flag'
);
select pg_temp.assert_true(
  (select child_id = 'inactive_status_child' and is_inactive
   from public.set_child_inactive('inactive_status_child', true)),
  'dedicated RPC returns the updated child and checked status'
);
select pg_temp.assert_true(
  (select is_active and is_inactive from public.children where id = 'inactive_status_child'),
  'inactive state is persisted separately from the archive flag'
);
select pg_temp.assert_true(
  (select to_jsonb(c) - array['is_inactive', 'updated_at'] = original.payload
   from public.children c cross join original_status_child original where c.id = 'inactive_status_child'),
  'inactive changes preserve all other child fields including long absence decisions'
);
select pg_temp.assert_true(
  (select to_jsonb(s) = original.payload
   from public.get_child_long_absence_states('inactive_status_child') s cross join original_absence_state original),
  'inactive children still have unchanged long absence state and counting'
);
select pg_temp.assert_true(
  (select to_jsonb(r) = original.payload
   from public.attendance_records r cross join original_attendance_record original
   where r.child_id = 'inactive_status_child'),
  'inactive changes preserve all attendance record fields'
);
select pg_temp.assert_true(
  (select count(*) = 1 from public.set_child_inactive('inactive_status_child', true)),
  'setting the same inactive value remains an idempotent single-child action'
);
select pg_temp.assert_true(
  (select not is_inactive from public.set_child_inactive('inactive_status_child', false)),
  'unchecking restores the child without changing their identity'
);
select pg_temp.assert_true(
  (select to_jsonb(s) = original.payload
   from public.get_child_long_absence_states('inactive_status_child') s cross join original_absence_state original),
  'reactivation does not reset long absence counting'
);

select * from public.set_child_inactive('inactive_status_child', true);
insert into public.children (id, organization_id, ministry_group, name)
values ('inactive_status_child', '00000000-0000-0000-0000-000000000001', 'elementary', 'Updated profile')
on conflict (id) do update set name = excluded.name;
select pg_temp.assert_true(
  (select is_inactive from public.children where id = 'inactive_status_child'),
  'older profile upserts that omit the new field preserve inactive status'
);

-- Long absence and attendance can change independently of the visibility flag.
select * from public.set_child_long_absence('inactive_status_child', false);
select pg_temp.assert_true(
  (select is_inactive from public.children where id = 'inactive_status_child'),
  'manual long absence reset preserves inactive status'
);
select * from public.set_child_long_absence('inactive_status_child', true);
update public.attendance_records set status = 'present' where child_id = 'inactive_status_child';
select pg_temp.assert_true(
  (select is_inactive and not long_absence_manual from public.children where id = 'inactive_status_child'),
  'returning attendance clears long absence but does not change inactive status'
);
select pg_temp.assert_true(
  (select consecutive_absence_weeks = 0 from public.get_child_long_absence_states('inactive_status_child')),
  'attendance still resets the absence counter while the child is inactive'
);
update public.attendance_records set qt_completed = false, note = 'Updated date note' where child_id = 'inactive_status_child';
select pg_temp.assert_true(
  (select is_inactive from public.children where id = 'inactive_status_child'),
  'QT and date-note writes preserve inactive status'
);

do $$
begin
  begin
    perform public.set_child_inactive('inactive_awana', true);
    raise exception 'AWANA RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_inactive('inactive_awana', false);
    raise exception 'AWANA uncheck RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_inactive('inactive_other', true);
    raise exception 'Other organization RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_inactive('inactive_archived', true);
    raise exception 'Archived child RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_inactive('missing-child', true);
    raise exception 'Missing child RPC unexpectedly allowed';
  exception when no_data_found then null;
  end;
  begin
    perform public.set_child_inactive('inactive_status_child', null);
    raise exception 'Null status unexpectedly allowed';
  exception when invalid_parameter_value then null;
  end;
  begin
    update public.children set is_inactive = true where id = 'inactive_awana';
    raise exception 'Direct AWANA inactive update unexpectedly allowed';
  exception when check_violation then null;
  end;
  begin
    update public.children set ministry_group = 'awana'
    where id = 'inactive_status_child';
    raise exception 'Moving an inactive child to AWANA unexpectedly allowed';
  exception when check_violation or foreign_key_violation then null;
  end;
  begin
    insert into public.children(id, organization_id, ministry_group, name, is_inactive)
    values ('forbidden-inactive', '00000000-0000-0000-0000-000000000002', 'elementary', 'forbidden', true);
    raise exception 'Other organization inactive insert unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.assert_true(
  not exists (select 1 from public.children where id = 'inactive_other'),
  'other organization profile remains hidden by RLS'
);

set role authenticated;
select pg_temp.assert_true(
  (select not is_inactive from public.set_child_inactive('inactive_status_child', false)),
  'authenticated callers retain the existing default-organization permissions'
);
set role untrusted;
do $$
begin
  begin
    perform public.set_child_inactive('inactive_status_child', true);
    raise exception 'Untrusted inactive RPC unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;
select pg_temp.assert_true(
  (select not prosecdef from pg_proc where oid = 'public.set_child_inactive(text,boolean)'::regprocedure),
  'inactive RPC runs with invoker permissions'
);
select pg_temp.assert_true(
  (select not is_inactive from public.children where id = 'inactive_other'),
  'forbidden writes leave other organizations unchanged'
);

-- Verify the actual data migration against representative existing rows.
insert into public.children(id, organization_id, ministry_group, name, registered_at, is_active)
values
  ('backfill_empty', '00000000-0000-0000-0000-000000000001', 'elementary', 'Empty registration', null, true),
  ('backfill_existing', '00000000-0000-0000-0000-000000000001', 'elementary', 'Existing registration', '2026-08-15', true),
  ('backfill_archived', '00000000-0000-0000-0000-000000000001', 'elementary', 'Archived registration', null, false),
  ('backfill_awana', '00000000-0000-0000-0000-000000000001', 'awana', 'AWANA registration', null, true),
  ('backfill_other', '00000000-0000-0000-0000-000000000002', 'elementary', 'Other registration', null, true);

create temporary table before_registration_backfill as
select c.id, c.registered_at,
  to_jsonb(c) - array['registered_at', 'updated_at'] as payload
from public.children c;
create temporary table attendance_before_backfill as
select to_jsonb(r) as payload from public.attendance_records r;

-- APPLY_REGISTRATION_BACKFILL_MIGRATION

select pg_temp.assert_true(
  (select registered_at = date '2026-01-01' from public.children where id = 'backfill_empty'),
  'missing default-organization elementary registration is filled'
);
select pg_temp.assert_true(
  (select registered_at = date '2026-01-01' from public.children where id = 'backfill_archived'),
  'the requested elementary null-date scope includes archived rows'
);
select pg_temp.assert_true(
  (select registered_at = date '2026-08-15' from public.children where id = 'backfill_existing'),
  'existing registration dates are not overwritten'
);
select pg_temp.assert_true(
  (select registered_at is null from public.children where id = 'backfill_awana'),
  'AWANA registration dates are not changed'
);
select pg_temp.assert_true(
  (select registered_at is null from public.children where id = 'backfill_other'),
  'other organization registration dates are not changed'
);
select pg_temp.assert_true(
  not exists (
    select 1 from public.children c join before_registration_backfill original on original.id = c.id
    where to_jsonb(c) - array['registered_at', 'updated_at'] is distinct from original.payload
  ), 'registration backfill changes no other profile fields'
);
select pg_temp.assert_true(
  not exists (
    (select to_jsonb(r) from public.attendance_records r except select payload from attendance_before_backfill)
    union all
    (select payload from attendance_before_backfill except select to_jsonb(r) from public.attendance_records r)
  ), 'registration backfill preserves every attendance record'
);
select pg_temp.assert_true(
  not exists (
    select 1 from public.children
    where organization_id = '00000000-0000-0000-0000-000000000001'::uuid
      and ministry_group = 'elementary' and registered_at is null
  ), 'all requested missing registration dates are covered'
);

select 'INACTIVE_SQL_TESTS_PASSED';
rollback;