begin;
insert into auth.users(id,email) values
 ('205006a7-fce7-4369-b2d0-bec109ef1fa1','capacity-employer@example.test'),
 ('205006a7-fce7-4369-b2d0-bec109ef1fa2','capacity-recruiter@example.test'),
 ('205006a7-fce7-4369-b2d0-bec109ef1fa9','scope-admin-2050@example.test');
insert into recruithub_admin.admins(user_id) values ('205006a7-fce7-4369-b2d0-bec109ef1fa9');
set local role authenticated;
select set_config('request.jwt.claim.sub','205006a7-fce7-4369-b2d0-bec109ef1fa1',true);
insert into public.rh_profiles(role,display_name) values ('employer','Capacity Employer');
select public.rh_submit_employer_company('Test RecruitHub','1234563218');
select set_config('request.jwt.claim.sub','205006a7-fce7-4369-b2d0-bec109ef1fa9',true);
select public.rh_admin_set_employer_verification('205006a7-fce7-4369-b2d0-bec109ef1fa1', 'verified', 'Synthetic fixture verified',
 (select (x->>'company_submission_id')::uuid from jsonb_array_elements(public.rh_admin_accounts(100,0)) x where x->>'account_id'='205006a7-fce7-4369-b2d0-bec109ef1fa1'));
select set_config('request.jwt.claim.sub','205006a7-fce7-4369-b2d0-bec109ef1fa1',true);
insert into public.rh_jobs(company,city,title,description,reward_pln,openings,status)
 values('Test RecruitHub','Poznań','Capacity test vacancy','One fictional position.',500,1,'published');
select set_config('request.jwt.claim.sub','205006a7-fce7-4369-b2d0-bec109ef1fa2',true);
insert into public.rh_profiles(role,display_name) values ('recruiter','Capacity Recruiter');
insert into public.rh_referrals(job_id,candidate_name,candidate_email,candidate_consent)
 select j.id,v.name,v.email,true from public.rh_jobs j cross join (
  values ('Capacity A','capacity-a@example.test'), ('Capacity B','capacity-b@example.test')
 ) v(name,email) where j.title='Capacity test vacancy';
select set_config('request.jwt.claim.sub','205006a7-fce7-4369-b2d0-bec109ef1fa1',true);
update public.rh_referrals set status='accepted' where candidate_email in ('capacity-a@example.test','capacity-b@example.test');
update public.rh_referrals set status='working' where candidate_email in ('capacity-a@example.test','capacity-b@example.test');
update public.rh_referrals set status='hired' where candidate_email='capacity-a@example.test';
do $$ begin
  begin
    update public.rh_referrals set status='hired' where candidate_email='capacity-b@example.test';
    raise exception 'Second hire exceeded capacity';
  exception when raise_exception then
    if SQLERRM<>'RH_VACANCY_FULL' then raise; end if;
  end;
  if (select hired_count from public.rh_jobs where title='Capacity test vacancy')<>1 then raise exception 'Hired count is wrong'; end if;
  if not exists(select 1 from public.rh_referrals where candidate_email='capacity-b@example.test' and status='working') then
    raise exception 'Failed operation changed status';
  end if;
  if (select count(*) from public.rh_referral_events e join public.rh_referrals r on r.id=e.referral_id where r.candidate_email='capacity-b@example.test' and e.status='hired')<>0 then
    raise exception 'Failed operation wrote history';
  end if;
  begin
    update public.rh_jobs set hired_count=0 where title='Capacity test vacancy';
    raise exception 'Browser role can change the protected count';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'Capacity guard, rollback of failed hire, and protected counter passed' as check_result;
