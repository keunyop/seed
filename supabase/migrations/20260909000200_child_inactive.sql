-- A separate reversible visibility flag; is_active remains the archive flag.
alter table public.children
  add column is_inactive boolean not null default false,
  add constraint children_inactive_elementary_check
    check (ministry_group = 'elementary' or not is_inactive);

create function public.set_child_inactive(p_child_id text, p_is_inactive boolean)
returns table (
  child_id text,
  is_inactive boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_is_inactive is null then
    raise exception 'Inactive status is required.' using errcode = '22023';
  end if;

  return query
  update public.children c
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
$$;

revoke all on function public.set_child_inactive(text, boolean) from public;
grant execute on function public.set_child_inactive(text, boolean) to anon, authenticated;

comment on column public.children.is_inactive is
  'Manual elementary roster visibility, separate from archival and long absence. Attendance history and absence counting are unchanged.';
comment on function public.set_child_inactive(text, boolean) is
  'Updates only the elementary inactive flag under the caller existing organization RLS.';