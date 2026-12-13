-- This script deliberately rolls back all synthetic test users and demo records.
begin;
insert into auth.users(id,email) values
 ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c01','rh-admin@example.test'),
 ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c02','rh-employer@example.test'),
 ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c03','rh-recruiter@example.test');
insert into public.rh_profiles(id,role,display_name) values
 ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c02','employer','Admin Test Employer'),
 ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c03','recruiter','Admin Test Recruiter');
insert into recruithub_admin.admins(user_id) values ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c01');
insert into recruithub_admin.demo_balances(account_id,demo_balance) values ('c7a114c5-9653-4f2e-90cf-fc46cf6f5c03',999999999);

set local role anon;
do $$
begin
  if has_function_privilege('public.rh_admin_access()','EXECUTE')
    or has_function_privilege('public.rh_admin_review_demo_request(uuid,text,text)','EXECUTE') then
    raise exception 'anonymous RPC exposed';
  end if;
end
$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','c7a114c5-9653-4f2e-90cf-fc46cf6f5c02',true);
do $$
begin
  if public.rh_admin_access() then raise exception 'member promoted themselves'; end if;
  if has_table_privilege('recruithub_admin.admins','INSERT')
    or has_table_privilege('recruithub_admin.demo_requests','SELECT') then
    raise exception 'members have direct private table access';
  end if;
  begin
    perform public.rh_admin_accounts();
    raise exception 'non-admin account list succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform public.rh_admin_create_demo_request(auth.uid(),'credit',100,'unauthorized','ae2862fd-92ca-47be-9d6d-c0c87987fd01');
    raise exception 'non-admin request succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform recruithub_admin.set_employer_verification(auth.uid(),'verified','unauthorized',null);
    raise exception 'direct inner RPC bypassed membership check';
  exception when insufficient_privilege then null; end;
  if public.rh_employer_company() is not null then raise exception 'Company exposed before submission'; end if;
  begin
    perform public.rh_submit_employer_company('Admin Test Legal','1234567890');
    raise exception 'Bad NIP accepted';
  exception when invalid_parameter_value then
    if sqlerrm<>'RH_INVALID_NIP' then raise; end if;
  end;
  if public.rh_submit_employer_company('Admin Test Legal','987-654-32-10')->>'verification_status'<>'pending'
     or public.rh_employer_company()->>'company_nip'<>'9876543210' then
    raise exception 'Company was not normalized or is not pending';
  end if;
  begin
    insert into public.rh_jobs(company,city,title,description,reward_pln,openings,status)
    values ('Admin Test Legal','Test','Test gate','Description',1,1,'published');
    raise exception 'Published without verification';
  exception when check_violation then
    if sqlerrm<>'RH_EMPLOYER_NOT_VERIFIED' then raise; end if;
  end;
  insert into public.rh_jobs(company,city,title,description,reward_pln,openings)
    values ('Admin Test Legal','Test','Company gate draft','Description',1,1);
  begin
    update public.rh_jobs set status='published' where title='Company gate draft';
    raise exception 'Draft went live before verification';
  exception when check_violation then
    if sqlerrm<>'RH_EMPLOYER_NOT_VERIFIED' then raise; end if;
  end;
  begin
    perform public.rh_admin_audit();
    raise exception 'non-admin saw audit';
  exception when insufficient_privilege then null; end;
end
$$;

select set_config('request.jwt.claim.sub','c7a114c5-9653-4f2e-90cf-fc46cf6f5c03',true);
do $$
begin
  begin
    perform public.rh_employer_company();
    raise exception 'Recruiter accessed employer company';
  exception when insufficient_privilege then null; end;
  begin
    perform public.rh_submit_employer_company('Admin Test Legal','9876543210');
    raise exception 'Recruiter submitted company';
  exception when insufficient_privilege then null; end;
end
$$;
select set_config('request.jwt.claim.sub','c7a114c5-9653-4f2e-90cf-fc46cf6f5c01',true);
do $$
declare employee uuid := 'c7a114c5-9653-4f2e-90cf-fc46cf6f5c02';
        recruiter uuid := 'c7a114c5-9653-4f2e-90cf-fc46cf6f5c03';
        credit_key uuid := 'ae2862fd-92ca-47be-9d6d-c0c87987fd01';
        rid uuid; detail jsonb; account jsonb; submission uuid;
begin
  if not public.rh_admin_access() then raise exception 'manually provisioned admin denied'; end if;
  if has_table_privilege('recruithub_admin.audit','INSERT') then
    raise exception 'admin can append directly under client role';
  end if;
  select a into account from jsonb_array_elements(public.rh_admin_accounts(100,0)) a where a->>'account_id'=employee::text;
  submission:=(account->>'company_submission_id')::uuid;
  if submission is null or account->>'company_name'<>'Admin Test Legal' or account->>'company_nip'<>'9876543210' then
    raise exception 'Admin company review payload incomplete';
  end if;
  begin
    perform public.rh_admin_set_employer_verification(employee,'verified','Stale review rejected','ae2862fd-92ca-47be-9d6d-c0c87987fd01');
    raise exception 'Stale review permitted';
  exception when object_not_in_prerequisite_state then
    if sqlerrm<>'RH_COMPANY_SUBMISSION_CHANGED' then raise; end if;
  end;
  begin
    perform public.rh_admin_set_employer_verification(recruiter,'verified','Fictional employer reviewed',submission);
    raise exception 'recruiter was marked as employer';
  exception when no_data_found then null; end;
  detail:=public.rh_admin_set_employer_verification(employee,'verified','Fictional employer reviewed',submission);
  if detail->>'status' <> 'verified' or detail->>'decided_by' <> auth.uid()::text
    or detail->>'reason' <> 'Fictional employer reviewed' then raise exception 'verification was not recorded'; end if;
  perform public.rh_admin_set_employer_verification(employee,'verified','Fictional employer reviewed',submission);
  if (select count(*) from jsonb_array_elements(public.rh_admin_audit(100,0)) a
      where a->>'event_type'='employer_verification' and a->>'target_id'=employee::text) <> 1 then
    raise exception 'verification retry duplicated audit';
  end if;
  begin
    perform public.rh_admin_create_demo_request(employee,'credit',0,'Test invalid amount',credit_key);
    raise exception 'nonpositive amount accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.rh_admin_create_demo_request(employee,'credit',10,'   ',credit_key);
    raise exception 'invalid reason accepted';
  exception when invalid_parameter_value then null; end;
  detail:=public.rh_admin_create_demo_request(employee,'credit',100,'Test credit request',credit_key);
  rid:=(detail->>'id')::uuid;
  if detail->>'status' <> 'pending' or detail ? 'idempotency_key' then raise exception 'request invalid'; end if;
  if public.rh_admin_create_demo_request(employee,'credit',100,'Test credit request',credit_key)->>'id' <> rid::text then
    raise exception 'idempotency key gave a different request';
  end if;
  begin
    perform public.rh_admin_create_demo_request(employee,'credit',101,'Test credit request',credit_key);
    raise exception 'different request reused its key';
  exception when invalid_parameter_value then null; end;
  select a into account from jsonb_array_elements(public.rh_admin_accounts(100,0)) a where a->>'account_id'=employee::text;
  if (account->>'demo_balance')::int <> 0 then raise exception 'pending request changed balance'; end if;
  detail:=public.rh_admin_review_demo_request(rid,'approve','Credit verified in sandbox');
  if detail->>'status' <> 'approved' or detail->>'reviewed_by' <> auth.uid()::text then raise exception 'approval not recorded'; end if;
  perform public.rh_admin_review_demo_request(rid,'approve','Credit verified in sandbox');
  begin
    perform public.rh_admin_review_demo_request(rid,'reject','Cannot reject after approval');
    raise exception 'conflicting review succeeded';
  exception when object_not_in_prerequisite_state then null; end;
  rid:=(public.rh_admin_create_demo_request(employee,'debit',101,'Test excessive debit','ae2862fd-92ca-47be-9d6d-c0c87987fd02')->>'id')::uuid;
  begin
    perform public.rh_admin_review_demo_request(rid,'approve','Would produce negative balance');
    raise exception 'overdrawn debit approved';
  exception when check_violation then null; end;
  if not exists(select 1 from jsonb_array_elements(public.rh_admin_demo_requests(100,0)) t where t->>'id'=rid::text and t->>'status'='pending') then
    raise exception 'failed debit changed request state';
  end if;
  perform public.rh_admin_review_demo_request(rid,'reject','The balance is too low');
  rid:=(public.rh_admin_create_demo_request(employee,'debit',40,'Test partial debit','ae2862fd-92ca-47be-9d6d-c0c87987fd03')->>'id')::uuid;
  perform public.rh_admin_review_demo_request(rid,'approve','Debit verified in sandbox');
  rid:=(public.rh_admin_create_demo_request(recruiter,'credit',2,'Test cumulative cap','ae2862fd-92ca-47be-9d6d-c0c87987fd04')->>'id')::uuid;
  begin
    perform public.rh_admin_review_demo_request(rid,'approve','Would exceed the demo cap');
    raise exception 'cumulative demo cap bypassed';
  exception when check_violation then null; end;
  rid:=(public.rh_admin_create_demo_request(recruiter,'credit',1,'Test permitted cap','ae2862fd-92ca-47be-9d6d-c0c87987fd05')->>'id')::uuid;
  perform public.rh_admin_review_demo_request(rid,'approve','Reaches cap without overflow');
  select a into account from jsonb_array_elements(public.rh_admin_accounts(100,0)) a where a->>'account_id'=employee::text;
  if (account->>'demo_balance')::int <> 60 then raise exception 'debit or duplicate prevention failed'; end if;
  if (select count(*) from jsonb_array_elements(public.rh_admin_audit(100,0)) a
      where a->>'event_type'='demo_approved' and a->>'target_id'=employee::text) <> 2 then
    raise exception 'approval retry corrupted audit';
  end if;
end
$$;

select set_config('request.jwt.claim.sub','c7a114c5-9653-4f2e-90cf-fc46cf6f5c02',true);
do $$
begin
  if public.rh_submit_employer_company('Admin Test Legal','987-654-32-10')->>'verification_status'<>'verified' then
    raise exception 'Unchanged resubmission cleared verification';
  end if;
  begin
    update public.rh_jobs set company='A different company',status='published' where title='Company gate draft';
    raise exception 'Verified A published under B';
  exception when check_violation then
    if sqlerrm<>'RH_COMPANY_NAME_MISMATCH' then raise; end if;
  end;
  update public.rh_jobs set company='  admin test LEGAL ',status='published' where title='Company gate draft';
  if not exists(select 1 from public.rh_jobs where title='Company gate draft' and company='Admin Test Legal' and status='published') then
    raise exception 'Verified matching job not published canonically';
  end if;
  begin
    update public.rh_jobs set company='A different company' where title='Company gate draft';
    raise exception 'Previously published company spoofed';
  exception when check_violation then
    if sqlerrm<>'RH_COMPANY_NAME_MISMATCH' then raise; end if;
  end;
  if public.rh_submit_employer_company('Test New Legal','9876543210')->>'verification_status'<>'pending' then
    raise exception 'Company changes did not reset verification';
  end if;
  update public.rh_jobs set description='Existing publication edit remains allowed' where title='Company gate draft';
  if not exists(select 1 from public.rh_jobs where title='Company gate draft' and company='Admin Test Legal' and status='published'
    and description='Existing publication edit remains allowed') then
    raise exception 'Existing publication was prematurely removed or blocked';
  end if;
end
$$;

reset role;
do $$
begin
  if (select count(*) from recruithub_admin.demo_entries e
      where e.account_id='c7a114c5-9653-4f2e-90cf-fc46cf6f5c02')<>2 then raise exception 'incorrect ledger-entry count'; end if;
  if (select b.demo_balance from recruithub_admin.demo_balances b
      where b.account_id='c7a114c5-9653-4f2e-90cf-fc46cf6f5c03')<>1000000000 then raise exception 'incorrect cap balance'; end if;
  begin
    delete from recruithub_admin.audit;
    raise exception 'audit is not append-only';
  exception when object_not_in_prerequisite_state then null; end;
  begin
    update recruithub_admin.demo_entries set signed_amount=1;
    raise exception 'ledger is not append-only';
  exception when object_not_in_prerequisite_state then null; end;
end
$$;
rollback;
select 'Admin RPC isolation, employer verification, balance bounds, idempotency and append-only history passed' as check_result;
