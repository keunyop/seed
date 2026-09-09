-- Requested one-time correction of missing elementary registration dates.
-- Existing dates, AWANA and other organizations are preserved. New children
-- created after this migration retain the existing registration-date behavior.
update public.children
set registered_at = date '2026-01-01'
where organization_id = '00000000-0000-0000-0000-000000000001'::uuid
  and ministry_group = 'elementary'
  and registered_at is null;