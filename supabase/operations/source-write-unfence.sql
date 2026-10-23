-- Original Seed project only. Restore only before destination writes begin.
-- After destination writes, synchronize the latest destination data back before rollback.
grant insert, update, delete, truncate, references, trigger on all tables in schema public to anon, authenticated;