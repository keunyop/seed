begin;
-- Original Seed project only. Wait for in-flight operations before fencing future writes.
set local lock_timeout = '8s';
lock table public.attendance_memos, public.attendance_records, public.attendance_sessions, public.child_parents, public.children, public.classes, public.family_open_app_state, public.organizations, public.teachers in access exclusive mode;
-- Run only against the original Seed project after all verification gates pass.
-- Existing anon/authenticated table grants were inspected and archived before cutover.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon, authenticated;
-- The three RPCs use SECURITY INVOKER, so table revocation also fences RPC writes.
-- Keep SELECT for final comparison and for rollback inspection until the project is paused.

commit;
