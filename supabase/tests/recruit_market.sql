-- Integration checks. Every synthetic row is rolled back; run as postgres.
begin;
insert into auth.users(id,email) values
 ('806f14f1-0f97-4e90-87c5-fba45e912401','employer-one@example.test'),
 ('806f14f1-0f97-4e90-87c5-fba45e912402','employer-two@example.test'),
 ('806f14f1-0f97-4e90-87c5-fba45e912403','recruiter-one@example.test'),
 ('806f14f1-0f97-4e90-87c5-fba45e912404','recruiter-two@example.test'),
 ('806f14f1-0f97-4e90-87c5-fba45e912409','scope-admin-806f@example.test');
insert into recruithub_admin.admins(user_id) values ('806f14f1-0f97-4e90-87c5-fba45e912409');
set local role authenticated;
select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912401',true);
insert into public.rh_profiles(role,display_name) values ('employer','Employer A');
insert into public.rh_jobs(company,city,title,description,reward_pln,openings,payout_days,status) values
 ('Test Company','Skwierzyna','Test published role','A fictional data set',600,1,21,'draft'),
 ('Test Company','Skwierzyna','Test private draft','A fictional data set',400,2,14,'draft');
do $$ begin
  begin
    update public.rh_jobs set status='published' where title='Test published role' and employer_id=auth.uid();
    raise exception 'Unverified employer was able to publish';
  exception when check_violation then
    if sqlerrm<>'RH_EMPLOYER_NOT_VERIFIED' then raise; end if;
  end;
  if public.rh_submit_employer_company('Test Company','1234563218')->>'verification_status'<>'pending' then
    raise exception 'Company not pending before independent review';
  end if;
end $$;
select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912409',true);
select public.rh_admin_set_employer_verification('806f14f1-0f97-4e90-87c5-fba45e912401', 'verified', 'Synthetic fixture verified',
 (select (x->>'company_submission_id')::uuid from jsonb_array_elements(public.rh_admin_accounts(100,0)) x where x->>'account_id'='806f14f1-0f97-4e90-87c5-fba45e912401'));
select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912401',true);
update public.rh_jobs set status='published' where title='Test published role' and employer_id=auth.uid();
do $$ begin
  if (select count(*) from public.rh_jobs where title in ('Test published role','Test private draft') and employer_id=auth.uid()) <> 2 then raise exception 'Employer cannot see own listings'; end if;
  begin
    update public.rh_profiles set role='recruiter' where id=auth.uid();
    raise exception 'Role change was allowed';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912403',true);
insert into public.rh_profiles(role,display_name) values ('recruiter','Recruiter A');
do $$ begin
  if exists(select 1 from public.rh_jobs where title='Test private draft') then raise exception 'Draft exposed to recruiter'; end if;
  if not exists(select 1 from public.rh_jobs where title='Test published role') then raise exception 'Published job not visible'; end if;
  begin
    insert into public.rh_jobs(company,city,title,description,reward_pln,openings) values('Denied Test','Poznań','Forbidden job','Fictional test data',1,1);
    raise exception 'Recruiter was able to publish';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.rh_referrals(job_id,candidate_name,candidate_email,candidate_consent)
    select id,'Fake Person','candidate@example.test',false from public.rh_jobs where title='Test published role';
    raise exception 'Referral accepted without consent';
  exception when check_violation or insufficient_privilege then null; end;
end $$;
insert into public.rh_favorites(job_id) select id from public.rh_jobs where title='Test published role';
insert into public.rh_referrals(job_id,candidate_name,candidate_email,candidate_consent)
select id,'Fake Person','Candidate@example.test',true from public.rh_jobs where title='Test published role';
do $$ begin
  if (select count(*) from public.rh_referral_events) <> 1 then raise exception 'History not visible to submitting recruiter'; end if;
  begin
    update public.rh_referrals set status='hired' where candidate_email='candidate@example.test';
    raise exception 'Recruiter was able to hire';
  exception when check_violation then null; end;
  begin
    insert into public.rh_referrals(job_id,candidate_name,candidate_email,candidate_consent)
    select id,'Fake Person','candidate@example.test',true from public.rh_jobs where title='Test published role';
    raise exception 'Duplicate referral was accepted';
  exception when unique_violation then null; end;
end $$;

select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912404',true);
insert into public.rh_profiles(role,display_name) values ('recruiter','Recruiter B');
do $$ begin
  if exists(select 1 from public.rh_referrals where candidate_email='candidate@example.test')
    or exists(select 1 from public.rh_referral_events)
    or exists(select 1 from public.rh_favorites) then raise exception 'Other recruiter can see private data'; end if;
end $$;
insert into public.rh_referrals(job_id,candidate_name,candidate_email,candidate_consent)
select id,'Second Fake Person','second-candidate@example.test',true from public.rh_jobs where title='Test published role';

select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912402',true);
insert into public.rh_profiles(role,display_name) values ('employer','Employer B');
do $$ begin
  if exists(select 1 from public.rh_referrals where candidate_email='candidate@example.test') then raise exception 'Other employer can read referral'; end if;
  if not exists(select 1 from public.rh_jobs where title='Test published role') then raise exception 'Other employer cannot see published catalog'; end if;
  if exists(select 1 from public.rh_jobs where title='Test private draft') then raise exception 'Other employer can see draft'; end if;
  if exists(select 1 from public.rh_jobs where title='Test published role' and employer_id=auth.uid()) then raise exception 'Other vacancy entered My vacancies'; end if;
  update public.rh_jobs set title='Unauthorized edit' where title='Test published role';
  if found then raise exception 'Other employer edited the published vacancy'; end if;
end $$;

select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912401',true);
do $$ begin
  if not exists(select 1 from public.rh_referrals where candidate_email='candidate@example.test') then raise exception 'Job owner cannot see referral'; end if;
  begin
    update public.rh_referrals set status='hired' where candidate_email='candidate@example.test';
    raise exception 'Employer skipped hiring steps';
  exception when check_violation then null; end;
end $$;
update public.rh_referrals set status='accepted' where candidate_email='candidate@example.test';
update public.rh_referrals set status='working' where candidate_email='candidate@example.test';
update public.rh_referrals set status='accepted' where candidate_email='second-candidate@example.test';
update public.rh_referrals set status='working' where candidate_email='second-candidate@example.test';
update public.rh_referrals set status='hired' where candidate_email='candidate@example.test';
do $$ begin
  if not exists(select 1 from public.rh_referrals where candidate_email='second-candidate@example.test' and status='working') then
    raise exception 'Second synthetic referral did not progress to working';
  end if;
  begin
    update public.rh_referrals set status='hired' where candidate_email='second-candidate@example.test';
    raise exception 'Second hire exceeded the only opening';
  exception when raise_exception then
    if sqlerrm<>'RH_VACANCY_FULL' then raise; end if;
  end;
  if not exists(select 1 from public.rh_referrals where candidate_email='second-candidate@example.test' and status='working') then
    raise exception 'Rejected hire unexpectedly changed the referral';
  end if;
end $$;
update public.rh_jobs set status='archived' where title='Test published role' and employer_id=auth.uid();

select set_config('request.jwt.claim.sub','806f14f1-0f97-4e90-87c5-fba45e912403',true);
do $$ begin
  if exists(select 1 from public.rh_jobs where title='Test published role') then raise exception 'Archived job still in recruiter feed'; end if;
  if not exists(select 1 from public.rh_referrals where status='hired' and job_title='Test published role') then raise exception 'Recruiter lost private referral after archive'; end if;
  if (select count(*) from public.rh_referral_events) <> 4 then raise exception 'Status audit history incomplete'; end if;
end $$;

set local role anon;
do $$ begin
  if has_table_privilege('public.rh_referrals','SELECT') or has_table_privilege('public.rh_jobs','SELECT') then
    raise exception 'Unauthenticated access granted';
  end if;
end $$;
rollback;
select 'RecruitHub: company gate, draft isolation, referral, hire capacity, and archive passed; fixtures rolled back' as check_result;
