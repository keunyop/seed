-- Standalone Seed schema for an existing Supabase project. No public objects or data are modified.

-- Derived from the verified Seed production schema on 2026-10-20; includes all prior migrations.

-- Copy data separately under a source write fence, then enable the Data API schema.

create schema seed;

revoke all on schema seed from public;

grant usage on schema seed to anon, authenticated;

alter default privileges in schema seed revoke execute on functions from public;

create table seed."attendance_memos" (
  "id" uuid default gen_random_uuid() not null,
  "organization_id" uuid not null,
  "session_date" date not null,
  "class_id" text,
  "teacher_id" text,
  "note" text not null,
  "is_secret" boolean default false not null,
  "saved_at" timestamp with time zone default now() not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "acknowledged_at" timestamp with time zone,
  "acknowledged_by_teacher_id" text,
  "ministry_group" text default 'elementary'::text not null
);

create table seed."attendance_records" (
  "id" uuid default gen_random_uuid() not null,
  "organization_id" uuid not null,
  "session_id" uuid not null,
  "child_id" text not null,
  "status" text,
  "qt_completed" boolean default false not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "note" text default ''::text not null,
  "ministry_group" text default 'elementary'::text not null
);

create table seed."attendance_sessions" (
  "id" uuid default gen_random_uuid() not null,
  "organization_id" uuid not null,
  "session_date" date not null,
  "note" text default ''::text not null,
  "share_with_pastor" boolean default false not null,
  "saved_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "ministry_group" text default 'elementary'::text not null
);

create table seed."child_parents" (
  "id" text not null,
  "organization_id" uuid not null,
  "child_id" text not null,
  "relation" text default 'other'::text not null,
  "name" text default ''::text not null,
  "phone" text default ''::text not null,
  "sort_order" integer default 0 not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "ministry_group" text default 'elementary'::text not null
);

create table seed."children" (
  "id" text not null,
  "organization_id" uuid not null,
  "class_id" text,
  "name" text not null,
  "photo_data_url" text,
  "gender" text default 'unspecified'::text not null,
  "birth_date" date,
  "birth_year" integer,
  "birth_month" integer,
  "birth_day" integer,
  "address" text,
  "email" text,
  "registered_at" date,
  "notes" text,
  "is_active" boolean default true not null,
  "sort_order" integer default 0 not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "ministry_group" text default 'elementary'::text not null,
  "long_absence_manual" boolean default false not null,
  "long_absence_marked_on" date,
  "long_absence_reset_on" date,
  "is_inactive" boolean default false not null
);

create table seed."classes" (
  "id" text not null,
  "organization_id" uuid not null,
  "name" text not null,
  "teacher_id" text,
  "sort_order" integer default 0 not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "ministry_group" text default 'elementary'::text not null
);

create table seed."family_open_app_state" (
  "id" text default 'default'::text not null,
  "state" jsonb not null,
  "updated_at" timestamp with time zone default now() not null
);

create table seed."organizations" (
  "id" uuid default gen_random_uuid() not null,
  "slug" text not null,
  "name" text not null,
  "department" text,
  "timezone" text default 'America/Vancouver'::text not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);

create table seed."teachers" (
  "id" text not null,
  "organization_id" uuid not null,
  "name" text not null,
  "photo_data_url" text,
  "birth_date" date,
  "birth_month" integer,
  "birth_day" integer,
  "phone" text,
  "is_active" boolean default true not null,
  "sort_order" integer default 0 not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "is_admin" boolean default false not null,
  "ministry_group" text default 'elementary'::text not null
);

alter table seed."attendance_memos" add constraint "attendance_memos_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."attendance_memos" add constraint "attendance_memos_note_not_empty" CHECK (length(TRIM(BOTH FROM note)) > 0);

alter table seed."attendance_records" add constraint "attendance_records_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."attendance_records" add constraint "attendance_records_note_length" CHECK (char_length(note) <= 100);

alter table seed."attendance_records" add constraint "attendance_records_status_check" CHECK (status = ANY (ARRAY['present'::text, 'absent'::text]));

alter table seed."attendance_sessions" add constraint "attendance_sessions_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."child_parents" add constraint "child_parents_has_contact" CHECK (length(TRIM(BOTH FROM name)) > 0 OR length(TRIM(BOTH FROM phone)) > 0);

alter table seed."child_parents" add constraint "child_parents_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."child_parents" add constraint "child_parents_relation_check" CHECK (relation = ANY (ARRAY['father'::text, 'mother'::text, 'other'::text]));

alter table seed."children" add constraint "children_birth_day_check" CHECK (birth_day >= 1 AND birth_day <= 31);

alter table seed."children" add constraint "children_birth_month_check" CHECK (birth_month >= 1 AND birth_month <= 12);

alter table seed."children" add constraint "children_gender_check" CHECK (gender = ANY (ARRAY['male'::text, 'female'::text, 'unspecified'::text]));

alter table seed."children" add constraint "children_inactive_elementary_check" CHECK (ministry_group = 'elementary'::text OR NOT is_inactive);

alter table seed."children" add constraint "children_long_absence_elementary_check" CHECK (ministry_group = 'elementary'::text OR NOT long_absence_manual AND long_absence_marked_on IS NULL AND long_absence_reset_on IS NULL);

alter table seed."children" add constraint "children_long_absence_manual_date_check" CHECK (long_absence_manual = (long_absence_marked_on IS NOT NULL));

alter table seed."children" add constraint "children_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."children" add constraint "children_name_not_empty" CHECK (length(TRIM(BOTH FROM name)) > 0);

alter table seed."classes" add constraint "classes_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."classes" add constraint "classes_name_not_empty" CHECK (length(TRIM(BOTH FROM name)) > 0);

alter table seed."family_open_app_state" add constraint "family_open_app_state_id_check" CHECK (id = 'default'::text);

alter table seed."organizations" add constraint "organizations_name_not_empty" CHECK (length(TRIM(BOTH FROM name)) > 0);

alter table seed."organizations" add constraint "organizations_slug_not_empty" CHECK (length(TRIM(BOTH FROM slug)) > 0);

alter table seed."teachers" add constraint "teachers_birth_day_check" CHECK (birth_day >= 1 AND birth_day <= 31);

alter table seed."teachers" add constraint "teachers_birth_month_check" CHECK (birth_month >= 1 AND birth_month <= 12);

alter table seed."teachers" add constraint "teachers_ministry_group_check" CHECK (ministry_group = ANY (ARRAY['elementary'::text, 'awana'::text]));

alter table seed."teachers" add constraint "teachers_name_not_empty" CHECK (length(TRIM(BOTH FROM name)) > 0);

alter table seed."attendance_memos" add constraint "attendance_memos_pkey" PRIMARY KEY (id);

alter table seed."attendance_records" add constraint "attendance_records_pkey" PRIMARY KEY (id);

alter table seed."attendance_sessions" add constraint "attendance_sessions_pkey" PRIMARY KEY (id);

alter table seed."child_parents" add constraint "child_parents_pkey" PRIMARY KEY (id);

alter table seed."children" add constraint "children_pkey" PRIMARY KEY (id);

alter table seed."classes" add constraint "classes_pkey" PRIMARY KEY (id);

alter table seed."family_open_app_state" add constraint "family_open_app_state_pkey" PRIMARY KEY (id);

alter table seed."organizations" add constraint "organizations_pkey" PRIMARY KEY (id);

alter table seed."teachers" add constraint "teachers_pkey" PRIMARY KEY (id);

alter table seed."attendance_records" add constraint "attendance_records_session_id_child_id_key" UNIQUE (session_id, child_id);

alter table seed."organizations" add constraint "organizations_slug_key" UNIQUE (slug);

CREATE INDEX teachers_organization_id_idx ON seed.teachers USING btree (organization_id);

CREATE INDEX classes_organization_id_idx ON seed.classes USING btree (organization_id);

CREATE INDEX classes_teacher_id_idx ON seed.classes USING btree (teacher_id);

CREATE INDEX children_organization_id_idx ON seed.children USING btree (organization_id);

CREATE INDEX children_class_id_idx ON seed.children USING btree (class_id);

CREATE INDEX child_parents_child_id_idx ON seed.child_parents USING btree (child_id);

CREATE INDEX attendance_sessions_organization_date_idx ON seed.attendance_sessions USING btree (organization_id, session_date);

CREATE INDEX attendance_records_session_id_idx ON seed.attendance_records USING btree (session_id);

CREATE INDEX attendance_records_child_id_idx ON seed.attendance_records USING btree (child_id);

CREATE INDEX attendance_memos_organization_date_idx ON seed.attendance_memos USING btree (organization_id, session_date, saved_at DESC);

CREATE INDEX attendance_memos_class_id_idx ON seed.attendance_memos USING btree (class_id);

CREATE INDEX attendance_memos_teacher_id_idx ON seed.attendance_memos USING btree (teacher_id);

CREATE INDEX attendance_memos_unacknowledged_idx ON seed.attendance_memos USING btree (organization_id, saved_at DESC) WHERE (acknowledged_at IS NULL);

CREATE UNIQUE INDEX attendance_sessions_organization_group_date_key ON seed.attendance_sessions USING btree (organization_id, ministry_group, session_date);

CREATE UNIQUE INDEX teachers_id_organization_group_key ON seed.teachers USING btree (id, organization_id, ministry_group);

CREATE UNIQUE INDEX classes_id_organization_group_key ON seed.classes USING btree (id, organization_id, ministry_group);

CREATE UNIQUE INDEX children_id_organization_group_key ON seed.children USING btree (id, organization_id, ministry_group);

CREATE UNIQUE INDEX attendance_sessions_id_organization_group_key ON seed.attendance_sessions USING btree (id, organization_id, ministry_group);

CREATE INDEX teachers_organization_group_idx ON seed.teachers USING btree (organization_id, ministry_group);

CREATE INDEX classes_organization_group_idx ON seed.classes USING btree (organization_id, ministry_group);

CREATE INDEX children_organization_group_idx ON seed.children USING btree (organization_id, ministry_group);

CREATE INDEX child_parents_organization_group_idx ON seed.child_parents USING btree (organization_id, ministry_group);

CREATE INDEX attendance_sessions_organization_group_date_idx ON seed.attendance_sessions USING btree (organization_id, ministry_group, session_date);

CREATE INDEX attendance_records_organization_group_idx ON seed.attendance_records USING btree (organization_id, ministry_group);

CREATE INDEX attendance_memos_organization_group_date_idx ON seed.attendance_memos USING btree (organization_id, ministry_group, session_date, saved_at DESC);

CREATE INDEX attendance_records_present_child_session_idx ON seed.attendance_records USING btree (organization_id, ministry_group, child_id, session_id) WHERE (status = 'present'::text);

alter table seed."attendance_memos" add constraint "attendance_memos_ack_teacher_same_group_fkey" FOREIGN KEY (acknowledged_by_teacher_id, organization_id, ministry_group) REFERENCES seed.teachers(id, organization_id, ministry_group) ON DELETE SET NULL (acknowledged_by_teacher_id);

alter table seed."attendance_memos" add constraint "attendance_memos_acknowledged_by_teacher_id_fkey" FOREIGN KEY (acknowledged_by_teacher_id) REFERENCES seed.teachers(id) ON DELETE SET NULL;

alter table seed."attendance_memos" add constraint "attendance_memos_class_id_fkey" FOREIGN KEY (class_id) REFERENCES seed.classes(id) ON DELETE SET NULL;

alter table seed."attendance_memos" add constraint "attendance_memos_class_same_group_fkey" FOREIGN KEY (class_id, organization_id, ministry_group) REFERENCES seed.classes(id, organization_id, ministry_group) ON DELETE SET NULL (class_id);

alter table seed."attendance_memos" add constraint "attendance_memos_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

alter table seed."attendance_memos" add constraint "attendance_memos_teacher_id_fkey" FOREIGN KEY (teacher_id) REFERENCES seed.teachers(id) ON DELETE SET NULL;

alter table seed."attendance_memos" add constraint "attendance_memos_teacher_same_group_fkey" FOREIGN KEY (teacher_id, organization_id, ministry_group) REFERENCES seed.teachers(id, organization_id, ministry_group) ON DELETE SET NULL (teacher_id);

alter table seed."attendance_records" add constraint "attendance_records_child_id_fkey" FOREIGN KEY (child_id) REFERENCES seed.children(id) ON DELETE CASCADE;

alter table seed."attendance_records" add constraint "attendance_records_child_same_group_fkey" FOREIGN KEY (child_id, organization_id, ministry_group) REFERENCES seed.children(id, organization_id, ministry_group) ON DELETE CASCADE;

alter table seed."attendance_records" add constraint "attendance_records_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

alter table seed."attendance_records" add constraint "attendance_records_session_id_fkey" FOREIGN KEY (session_id) REFERENCES seed.attendance_sessions(id) ON DELETE CASCADE;

alter table seed."attendance_records" add constraint "attendance_records_session_same_group_fkey" FOREIGN KEY (session_id, organization_id, ministry_group) REFERENCES seed.attendance_sessions(id, organization_id, ministry_group) ON DELETE CASCADE;

alter table seed."attendance_sessions" add constraint "attendance_sessions_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

alter table seed."child_parents" add constraint "child_parents_child_id_fkey" FOREIGN KEY (child_id) REFERENCES seed.children(id) ON DELETE CASCADE;

alter table seed."child_parents" add constraint "child_parents_child_same_group_fkey" FOREIGN KEY (child_id, organization_id, ministry_group) REFERENCES seed.children(id, organization_id, ministry_group) ON DELETE CASCADE;

alter table seed."child_parents" add constraint "child_parents_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

alter table seed."children" add constraint "children_class_id_fkey" FOREIGN KEY (class_id) REFERENCES seed.classes(id) ON DELETE SET NULL;

alter table seed."children" add constraint "children_class_same_group_fkey" FOREIGN KEY (class_id, organization_id, ministry_group) REFERENCES seed.classes(id, organization_id, ministry_group) ON DELETE SET NULL (class_id);

alter table seed."children" add constraint "children_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

alter table seed."classes" add constraint "classes_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

alter table seed."classes" add constraint "classes_teacher_id_fkey" FOREIGN KEY (teacher_id) REFERENCES seed.teachers(id) ON DELETE SET NULL;

alter table seed."classes" add constraint "classes_teacher_same_group_fkey" FOREIGN KEY (teacher_id, organization_id, ministry_group) REFERENCES seed.teachers(id, organization_id, ministry_group) ON DELETE SET NULL (teacher_id);

alter table seed."teachers" add constraint "teachers_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES seed.organizations(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION seed.set_family_open_app_state_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
SET search_path TO ''
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION seed.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
SET search_path TO ''
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION seed.clear_child_manual_long_absence_on_attendance()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.ministry_group <> 'elementary' or new.status is distinct from 'present' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  update seed.children c
  set long_absence_manual = false,
      long_absence_marked_on = null
  from seed.attendance_sessions s, seed.organizations o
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
$function$
;

CREATE OR REPLACE FUNCTION seed.get_child_long_absence_states(p_child_id text DEFAULT NULL::text)
 RETURNS TABLE(child_id text, is_long_term_absent boolean, consecutive_absence_weeks integer, as_of_date date)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
    from seed.children c
    join seed.organizations o on o.id = c.organization_id
    where c.organization_id = '00000000-0000-0000-0000-000000000001'::uuid
      and c.ministry_group = 'elementary'
      and c.is_active
      and (p_child_id is null or c.id = p_child_id)
  ), attendance_boundaries as (
    select c.*, attendance.latest_present_on
    from eligible_children c
    left join lateral (
      select max(s.session_date) as latest_present_on
      from seed.attendance_records r
      join seed.attendance_sessions s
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
$function$
;

CREATE OR REPLACE FUNCTION seed.set_child_long_absence(p_child_id text, p_is_long_term_absent boolean)
 RETURNS TABLE(child_id text, is_long_term_absent boolean, consecutive_absence_weeks integer, as_of_date date)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  changed_child_id text;
begin
  if p_is_long_term_absent is null then
    raise exception 'Long absence status is required.' using errcode = '22023';
  end if;

  update seed.children c
  set long_absence_manual = p_is_long_term_absent,
      long_absence_marked_on = case
        when p_is_long_term_absent then (current_timestamp at time zone o.timezone)::date
        else null
      end,
      long_absence_reset_on = case
        when p_is_long_term_absent then c.long_absence_reset_on
        else (current_timestamp at time zone o.timezone)::date
      end
  from seed.organizations o
  where c.id = p_child_id
    and c.organization_id = o.id
    and c.organization_id = '00000000-0000-0000-0000-000000000001'::uuid
    and c.ministry_group = 'elementary'
    and c.is_active
  returning c.id into changed_child_id;

  if changed_child_id is null then
    raise exception 'The child is unavailable.' using errcode = 'P0002';
  end if;

  return query select * from seed.get_child_long_absence_states(changed_child_id);
end;
$function$
;

CREATE OR REPLACE FUNCTION seed.set_child_inactive(p_child_id text, p_is_inactive boolean)
 RETURNS TABLE(child_id text, is_inactive boolean)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if p_is_inactive is null then
    raise exception 'Inactive status is required.' using errcode = '22023';
  end if;

  return query
  update seed.children c
  set is_inactive = p_is_inactive
  where c.id = p_child_id
    and c.organization_id = '00000000-0000-0000-0000-000000000001'::uuid
    and c.ministry_group = 'elementary'
    and c.is_active
  returning c.id, c.is_inactive;

  if not found then
    raise exception 'The child is unavailable.' using errcode = 'P0002';
  end if;
end;
$function$
;

CREATE TRIGGER set_family_open_app_state_updated_at BEFORE UPDATE ON seed.family_open_app_state FOR EACH ROW EXECUTE FUNCTION seed.set_family_open_app_state_updated_at();

CREATE TRIGGER set_organizations_updated_at BEFORE UPDATE ON seed.organizations FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_teachers_updated_at BEFORE UPDATE ON seed.teachers FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_classes_updated_at BEFORE UPDATE ON seed.classes FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_children_updated_at BEFORE UPDATE ON seed.children FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_child_parents_updated_at BEFORE UPDATE ON seed.child_parents FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_attendance_sessions_updated_at BEFORE UPDATE ON seed.attendance_sessions FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_attendance_records_updated_at BEFORE UPDATE ON seed.attendance_records FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER set_attendance_memos_updated_at BEFORE UPDATE ON seed.attendance_memos FOR EACH ROW EXECUTE FUNCTION seed.set_updated_at();

CREATE TRIGGER clear_child_manual_long_absence_on_attendance AFTER INSERT OR UPDATE OF status ON seed.attendance_records FOR EACH ROW EXECUTE FUNCTION seed.clear_child_manual_long_absence_on_attendance();

alter table seed."attendance_memos" enable row level security;

alter table seed."attendance_records" enable row level security;

alter table seed."attendance_sessions" enable row level security;

alter table seed."child_parents" enable row level security;

alter table seed."children" enable row level security;

alter table seed."classes" enable row level security;

alter table seed."family_open_app_state" enable row level security;

alter table seed."organizations" enable row level security;

alter table seed."teachers" enable row level security;

create policy "family open app state read" on seed."family_open_app_state" as PERMISSIVE for SELECT to "anon", "authenticated" using (true);

create policy "family open app state insert" on seed."family_open_app_state" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((id = 'default'::text));

create policy "family open app state update" on seed."family_open_app_state" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((id = 'default'::text)) with check ((id = 'default'::text));

create policy "default organization read" on seed."organizations" as PERMISSIVE for SELECT to "anon", "authenticated" using ((id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization insert" on seed."organizations" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization update" on seed."organizations" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization delete" on seed."organizations" as PERMISSIVE for DELETE to "anon", "authenticated" using (false);

create policy "default organization rows read" on seed."teachers" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."teachers" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."teachers" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."teachers" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows read" on seed."classes" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."classes" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."classes" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."classes" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows read" on seed."children" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."children" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."children" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."children" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows read" on seed."child_parents" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."child_parents" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."child_parents" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."child_parents" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows read" on seed."attendance_sessions" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."attendance_sessions" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."attendance_sessions" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."attendance_sessions" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows read" on seed."attendance_records" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."attendance_records" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."attendance_records" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."attendance_records" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows read" on seed."attendance_memos" as PERMISSIVE for SELECT to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows insert" on seed."attendance_memos" as PERMISSIVE for INSERT to "anon", "authenticated" with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows update" on seed."attendance_memos" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid)) with check ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

create policy "default organization rows delete" on seed."attendance_memos" as PERMISSIVE for DELETE to "anon", "authenticated" using ((organization_id = '00000000-0000-0000-0000-000000000001'::uuid));

revoke all on all tables in schema seed from anon, authenticated;

grant select, insert, update, delete on all tables in schema seed to anon, authenticated;

revoke all on all functions in schema seed from public, anon, authenticated;

grant execute on function seed.get_child_long_absence_states(text), seed.set_child_long_absence(text, boolean), seed.set_child_inactive(text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
