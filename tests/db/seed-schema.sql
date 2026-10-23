begin;
insert into seed.organizations (id,slug,name) values ('00000000-0000-0000-0000-000000000001','default','Seed isolation test'),('10000000-0000-0000-0000-000000000001','other','Other');
insert into seed.children (id,organization_id,name,ministry_group,registered_at) values
 ('schema-elementary','00000000-0000-0000-0000-000000000001','Synthetic elementary','elementary','2026-01-01'),
 ('schema-awana','00000000-0000-0000-0000-000000000001','Synthetic AWANA','awana','2026-01-01'),
 ('schema-other','10000000-0000-0000-0000-000000000001','Synthetic other','elementary','2026-01-01');
set local role anon;
do $$
begin
 if (select count(*) from seed.children) <> 2 then raise exception 'Cross organization read'; end if;
 if (select count(*) from seed.organizations) <> 1 then raise exception 'Organization read'; end if;
 perform seed.set_child_inactive('schema-elementary',true);
 if not (select is_inactive from seed.children where id='schema-elementary') then raise exception 'Inactive RPC'; end if;
 perform seed.set_child_inactive('schema-elementary',false);
 perform seed.set_child_long_absence('schema-elementary',true);
 if not (select is_long_term_absent from seed.get_child_long_absence_states('schema-elementary')) then raise exception 'Long absence RPC'; end if;
 begin
  perform seed.set_child_inactive('schema-awana',true);
  raise exception 'AWANA RPC accepted';
 exception when no_data_found then null; end;
 begin
  perform seed.set_child_inactive('schema-other',true);
  raise exception 'Other organization RPC accepted';
 exception when no_data_found then null; end;
 begin
  insert into seed.children (id,organization_id,name,ministry_group) values ('forbidden','10000000-0000-0000-0000-000000000001','Forbidden','elementary');
  raise exception 'Other organization insert accepted';
 exception when insufficient_privilege then null; end;
 if has_table_privilege('anon','seed.children','truncate') then raise exception 'Anon can truncate'; end if;
 if has_table_privilege('anon','public.quizeey_isolation_probe','select') then raise exception 'Public grants changed'; end if;
end $$;
reset role;
set local role untrusted;
do $$ begin
 begin
  perform count(*) from seed.children;
  raise exception 'Untrusted access accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select value from public.quizeey_isolation_probe) <> 'unchanged' then raise exception 'Public data changed'; end if;
 if public.quizeey_isolation_probe_fn() <> 42 then raise exception 'Public function changed'; end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='seed' and c.relkind='r' and c.relrowsecurity) <> 9 then raise exception 'RLS missing'; end if;
 if exists(select 1 from pg_constraint co join pg_class c on c.oid=co.conrelid join pg_namespace n on n.oid=c.relnamespace join pg_class f on f.oid=co.confrelid join pg_namespace fn on fn.oid=f.relnamespace where n.nspname='seed' and co.contype='f' and fn.nspname<>'seed') then raise exception 'Cross application FK'; end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='seed' and p.prosecdef) then raise exception 'Definer function'; end if;
end $$;
rollback;
select 'SEED_SCHEMA_ISOLATION_PASSED';