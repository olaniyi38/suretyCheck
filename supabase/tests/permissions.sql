\set ON_ERROR_STOP on
begin;

do $$
begin
  if has_schema_privilege('anon', 'suretycheck', 'USAGE')
    or has_schema_privilege('authenticated', 'suretycheck', 'USAGE') then
    raise exception 'Workflow schema is reachable by an API role';
  end if;

  if exists (
    select 1
    from pg_class as tables
    join pg_namespace as schemas on tables.relnamespace = schemas.oid
    where schemas.nspname = 'suretycheck'
      and tables.relkind = 'r'
      and not tables.relrowsecurity
  ) then
    raise exception 'A workflow table does not have row-level security enabled';
  end if;
end
$$;

rollback;
