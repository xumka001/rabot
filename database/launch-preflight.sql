-- Read-only inspection before changing the existing RecruitHub database.
-- Run as an authorized database operator; returns schema metadata, not user records.
begin read only;
select current_database() as database_name, current_setting('server_version') as server_version;
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p','v','m')
  and c.relname like 'rh\_%' escape '\' order by c.relname;
select table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns where table_schema='public'
  and table_name like 'rh\_%' escape '\' order by table_name,ordinal_position;
select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies where schemaname='public' and tablename like 'rh\_%' escape '\'
order by tablename,policyname;
select n.nspname as schema_name,p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as argument_types,
       p.prosecdef as security_definer,
       has_function_privilege('anon',p.oid,'execute') as anon_execute,
       has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname like 'rh\_%' escape '\'
order by p.proname,argument_types;
select grantee,table_name,privilege_type
from information_schema.role_table_grants
where table_schema='public' and table_name like 'rh\_%' escape '\'
  and grantee in ('anon','authenticated','PUBLIC')
order by table_name,grantee,privilege_type;
rollback;
