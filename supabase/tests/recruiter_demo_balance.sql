begin;
insert into auth.users(id,email) values ('11c69e04-2feb-4a2e-a70c-4a8f4decf101','balance-qa-0@example.test'),('11c69e04-2feb-4a2e-a70c-4a8f4decf102','balance-qa-1@example.test'),('11c69e04-2feb-4a2e-a70c-4a8f4decf103','balance-qa-2@example.test'),('11c69e04-2feb-4a2e-a70c-4a8f4decf104','balance-qa-3@example.test'),('11c69e04-2feb-4a2e-a70c-4a8f4decf105','balance-qa-4@example.test');
insert into public.rh_profiles(id,role,display_name) values ('11c69e04-2feb-4a2e-a70c-4a8f4decf101','recruiter','Balance QA 0'),('11c69e04-2feb-4a2e-a70c-4a8f4decf102','recruiter','Balance QA 1'),('11c69e04-2feb-4a2e-a70c-4a8f4decf103','employer','Balance QA 2'),('11c69e04-2feb-4a2e-a70c-4a8f4decf105','recruiter','Balance QA 4');
insert into recruithub_admin.demo_balances(account_id,demo_balance) values ('11c69e04-2feb-4a2e-a70c-4a8f4decf101',42),('11c69e04-2feb-4a2e-a70c-4a8f4decf102',123),('11c69e04-2feb-4a2e-a70c-4a8f4decf103',88);
set local role authenticated;
do $$
declare c record;
begin
  for c in select * from (values ('11c69e04-2feb-4a2e-a70c-4a8f4decf101',42::bigint),('11c69e04-2feb-4a2e-a70c-4a8f4decf102',123::bigint),('11c69e04-2feb-4a2e-a70c-4a8f4decf105',0::bigint)) as v(user_id, expected)
  loop
    perform set_config('request.jwt.claim.sub',c.user_id,true);
    if public.rh_recruiter_demo_balance() is distinct from c.expected then raise exception 'Unexpected or incorrectly scoped balance'; end if;
  end loop;
  if has_table_privilege('recruithub_admin.demo_balances','SELECT') then raise exception 'Ledger accidentally exposed'; end if;
  for c in select * from (values ('11c69e04-2feb-4a2e-a70c-4a8f4decf103'),('11c69e04-2feb-4a2e-a70c-4a8f4decf104')) v(user_id)
  loop
    perform set_config('request.jwt.claim.sub',c.user_id,true);
    begin
      perform public.rh_recruiter_demo_balance();
      raise exception 'Non-recruiter was allowed';
    exception when insufficient_privilege then null; end;
  end loop;
end
$$;
set local role anon;
do $$ begin
  if has_function_privilege('public.rh_recruiter_demo_balance()','EXECUTE') then raise exception 'Anonymous execute allowed'; end if;
end $$;
rollback;
select 'Recruiter own-balance access and role isolation verified' as check_result;
