-- Elementary long absence is calculated from completed Sundays when read.
-- These columns record only explicit manual decisions, not a cached counter.
alter table public.children
  add column long_absence_manual boolean not null default false,
  add column long_absence_marked_on date,
  add column long_absence_reset_on date,
  add constraint children_long_absence_manual_date_check
    check (long_absence_manual = (long_absence_marked_on is not null)),
  add constraint children_long_absence_elementary_check
    check (
      ministry_group = 'elementary'
      or (
        not long_absence_manual
        and long_absence_marked_on is null
        and long_absence_reset_on is null
      )
    );

create index attendance_records_present_child_session_idx
  on public.attendance_records (organization_id, ministry_group, child_id, session_id)
  where status = 'present';

create function public.get_child_long_absence_states(p_child_id text default null)
returns table (
  child_id text,
  is_long_term_absent boolean,
  consecutive_absence_weeks integer,
  as_of_date date
)
language sql
stable
security invoker
set search_path = ''
as $$
  with eligible_children as (
    select
      c.id,
      c.organization_id,
      c.ministry_group,
      c.long_absence_manual,
      c.long_absence_marked_on,
      c.long_absence_reset_on,
      coalesce(c.registered_at, (c.created_at at time zone o.timezone)::date) as registered_on,
      (current_timestamp at time zone o.timezone)::date as today
    from public.children c
    join public.organizations o on o.id = c.organization_id
    where c.organization_id = '00000000-0000-0000-0000-000000000001'::uuid
      and c.ministry_group = 'elementary'
      and c.is_active
      and (p_child_id is null or c.id = p_child_id)
  ), attendance_boundaries as (
    select c.*, attendance.latest_present_on
    from eligible_children c
    left join lateral (
      select max(s.session_date) as latest_present_on
      from public.attendance_records r
      join public.attendance_sessions s
        on s.id = r.session_id
        and s.organization_id = r.organization_id
        and s.ministry_group = r.ministry_group
      where r.child_id = c.id
        and r.organization_id = c.organization_id
        and r.ministry_group = c.ministry_group
        and r.status = 'present'
        and s.session_date <= c.today
    ) attendance on true
  ), counting_starts as (
    select b.*, greatest(
      b.registered_on,
      b.latest_present_on + 1,
      b.long_absence_reset_on + 1
    ) as starts_on
    from attendance_boundaries b
  ), first_sundays as (
    select c.*, c.starts_on + ((7 - extract(dow from c.starts_on)::integer) % 7) as first_sunday
    from counting_starts c
  ), counted as (
    select s.*, case
      when s.first_sunday >= s.today then 0
      else ((s.today - 1 - s.first_sunday) / 7) + 1
    end as absence_weeks
    from first_sundays s
  )
  select
    c.id,
    (
      c.long_absence_manual
      -- A pre-recorded future attendance starts to apply on its calendar date.
      -- An existing attendance on the manual marking date must not undo a
      -- subsequent manual check; actual same-day transitions use the trigger.
      and (c.latest_present_on is null or c.latest_present_on <= c.long_absence_marked_on)
    ) or c.absence_weeks >= 8,
    c.absence_weeks,
    c.today
  from counted c;
$$;

create function public.set_child_long_absence(p_child_id text, p_is_long_term_absent boolean)
returns table (
  child_id text,
  is_long_term_absent boolean,
  consecutive_absence_weeks integer,
  as_of_date date
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  changed_child_id text;
begin
  if p_is_long_term_absent is null then
    raise exception 'Long absence status is required.' using errcode = '22023';
  end if;

  update public.children c
  set long_absence_manual = p_is_long_term_absent,
      long_absence_marked_on = case
        when p_is_long_term_absent then (current_timestamp at time zone o.timezone)::date
        else null
      end,
      long_absence_reset_on = case
        when p_is_long_term_absent then c.long_absence_reset_on
        else (current_timestamp at time zone o.timezone)::date
      end
  from public.organizations o
  where c.id = p_child_id
    and c.organization_id = o.id
    and c.organization_id = '00000000-0000-0000-0000-000000000001'::uuid
    and c.ministry_group = 'elementary'
    and c.is_active
  returning c.id into changed_child_id;

  if changed_child_id is null then
    raise exception 'The child is unavailable.' using errcode = 'P0002';
  end if;

  return query select * from public.get_child_long_absence_states(changed_child_id);
end;
$$;

create function public.clear_child_manual_long_absence_on_attendance()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.ministry_group <> 'elementary' or new.status is distinct from 'present' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  update public.children c
  set long_absence_manual = false,
      long_absence_marked_on = null
  from public.attendance_sessions s, public.organizations o
  where c.id = new.child_id
    and c.organization_id = new.organization_id
    and c.ministry_group = new.ministry_group
    and c.organization_id = o.id
    and c.long_absence_manual
    and s.id = new.session_id
    and s.organization_id = c.organization_id
    and s.ministry_group = c.ministry_group
    and s.session_date >= c.long_absence_marked_on
    and s.session_date <= (current_timestamp at time zone o.timezone)::date;

  -- Do not write a reset date for attendance. Correcting or undoing that
  -- attendance must let the next read recalculate the actual streak.
  return new;
end;
$$;

create trigger clear_child_manual_long_absence_on_attendance
after insert or update of status on public.attendance_records
for each row execute function public.clear_child_manual_long_absence_on_attendance();

revoke all on function public.get_child_long_absence_states(text) from public;
revoke all on function public.set_child_long_absence(text, boolean) from public;
revoke all on function public.clear_child_manual_long_absence_on_attendance() from public;
grant execute on function public.get_child_long_absence_states(text) to anon, authenticated;
grant execute on function public.set_child_long_absence(text, boolean) to anon, authenticated;

comment on function public.get_child_long_absence_states(text) is
  'Current elementary long absence under caller RLS: missing completed Sundays count as absence; today and future dates do not.';
comment on column public.children.long_absence_reset_on is
  'Manual uncheck resets counting after this organization-local date. Attendance resets are derived from records.';