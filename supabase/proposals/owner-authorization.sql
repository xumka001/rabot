-- PROPOSAL ONLY: outside migration discovery. Do not apply without confirmed rollout.
-- This deliberately seeds nobody. Applying before provisioning disables admin access.
-- In the same operator-controlled rollout transaction after this DDL, insert exactly
-- one confirmed Supabase Auth UUID into recruithub_admin.site_owner(user_id).
-- Never infer the UUID from a handle or accept it from a client.
begin;
create table recruithub_admin.site_owner (
  singleton boolean primary key default true check(singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade
);
alter table recruithub_admin.site_owner enable row level security;
revoke all on recruithub_admin.site_owner from public, anon, authenticated, service_role;
create function recruithub_admin.is_owner(p_user_id uuid) returns boolean
  language sql stable security definer set search_path='' as $$
  select exists(select 1 from recruithub_admin.site_owner o where o.user_id=p_user_id)
$$;
create function recruithub_admin.owner_access() returns boolean
  language sql stable security definer set search_path='' as $$
  select recruithub_admin.is_owner((select auth.uid()))
$$;
create function public.rh_owner_access() returns boolean
  language sql stable security invoker set search_path='' as $$
  select recruithub_admin.owner_access()
$$;
revoke all on function recruithub_admin.is_owner(uuid),recruithub_admin.owner_access(),public.rh_owner_access()
  from public, anon, authenticated, service_role;
grant execute on function recruithub_admin.owner_access(),public.rh_owner_access() to authenticated;
create or replace function recruithub_admin.has_admin_access() returns boolean
  language sql stable security definer set search_path='' as $$
  select recruithub_admin.owner_access()
$$;
alter policy rh_jobs_read on public.rh_jobs using (
  employer_id=(select auth.uid()) or (
    status='published' and ((select public.rh_owner_access()) or (select role from public.rh_profiles where id=(select auth.uid())) in ('employer','recruiter'))
  )
);
alter policy rh_jobs_create on public.rh_jobs with check (
  employer_id=(select auth.uid()) and status in ('draft','published')
  and ((select public.rh_owner_access()) or (select role from public.rh_profiles where id=(select auth.uid()))='employer')
);
alter policy rh_jobs_edit on public.rh_jobs using (
  employer_id=(select auth.uid()) and ((select public.rh_owner_access()) or (select role from public.rh_profiles where id=(select auth.uid()))='employer')
) with check (employer_id=(select auth.uid()));
alter policy rh_referrals_create on public.rh_referrals with check (
  recruiter_id=(select auth.uid()) and status='submitted' and candidate_consent
  and ((select public.rh_owner_access()) or (select role from public.rh_profiles where id=(select auth.uid()))='recruiter')
  and exists(select 1 from public.rh_jobs j where j.id=job_id and j.status='published' and j.employer_id<>(select auth.uid()))
);
alter policy rh_favorites_save on public.rh_favorites with check (
  recruiter_id=(select auth.uid()) and ((select public.rh_owner_access()) or (select role from public.rh_profiles where id=(select auth.uid()))='recruiter')
  and exists(select 1 from public.rh_jobs j where j.id=job_id and j.status='published')
);
create or replace function recruithub_admin.require_employer() returns uuid
  language plpgsql stable security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null or not exists(select 1 from public.rh_profiles p where p.id=actor and (p.role='employer' or recruithub_admin.is_owner(p.id))) then
    raise exception 'Employer access required' using errcode='42501';
  end if;
  return actor;
end
$$;
create or replace function recruithub_admin.submit_employer_company(p_legal_name text,p_nip text) returns jsonb
  language plpgsql security definer set search_path='' as $$
declare actor uuid := recruithub_admin.require_employer();
        legal_name text := btrim(p_legal_name);
        clean_nip text;
        checksum integer := 0;
        weights integer[] := array[6,5,7,2,3,4,5,6,7];
        i integer;
        prior recruithub_admin.employer_companies;
        result recruithub_admin.employer_companies;
begin
  if legal_name is null or length(legal_name) not between 2 and 120 or p_nip is null or length(p_nip)>30 then
    raise exception 'RH_INVALID_COMPANY' using errcode='22023';
  end if;
  clean_nip := regexp_replace(p_nip,'[[:space:]-]','','g');
  if clean_nip !~ '^[1-9][0-9]{9}$' or clean_nip=repeat(left(clean_nip,1),10) then
    raise exception 'RH_INVALID_NIP' using errcode='22023';
  end if;
  for i in 1..9 loop
    checksum := checksum + substr(clean_nip,i,1)::integer * weights[i];
  end loop;
  if mod(checksum,11)<>right(clean_nip,1)::integer then
    raise exception 'RH_INVALID_NIP' using errcode='22023';
  end if;
  -- Lock the parent to serialize first submissions even before a company row exists.
  perform 1 from public.rh_profiles p where p.id=actor and (p.role='employer' or recruithub_admin.is_owner(p.id)) for update;
  if not found then raise exception 'Employer not found' using errcode='P0002'; end if;
  select * into prior from recruithub_admin.employer_companies v where v.employer_id=actor for update;
  if found and prior.company_name=legal_name and prior.company_nip=clean_nip then
    return recruithub_admin.company_json(prior);
  end if;
  insert into recruithub_admin.employer_companies(employer_id,company_name,company_nip)
    values(actor,legal_name,clean_nip)
  on conflict (employer_id) do update
    set company_name=excluded.company_name,company_nip=excluded.company_nip,submitted_at=now(),submission_id=excluded.submission_id,
        status='pending',reason=null,decided_by=null,decided_at=null
  returning * into result;
  insert into recruithub_admin.audit(event_type,target_id,actor_id,reason,details)
    values('company_submitted',actor,actor,'Company submitted for review',
      jsonb_build_object('previous_status',prior.status,'status','pending','submission_id',result.submission_id));
  return recruithub_admin.company_json(result);
end
$$;
create or replace function recruithub_admin.set_employer_verification(p_employer_id uuid,p_status text,p_reason text,p_expected_submission_id uuid) returns jsonb
  language plpgsql security definer set search_path='' as $$
declare actor uuid := recruithub_admin.require_admin();
        why text := recruithub_admin.validate_reason(p_reason);
        prior recruithub_admin.employer_companies;
        result recruithub_admin.employer_companies;
begin
  if p_employer_id is null or p_status is null or p_status not in ('verified','rejected') then
    raise exception 'Invalid employer verification' using errcode='22023';
  end if;
  perform 1 from public.rh_profiles p where p.id=p_employer_id and (p.role='employer' or recruithub_admin.is_owner(p.id)) for key share;
  if not found then raise exception 'Employer not found' using errcode='P0002'; end if;
  select * into prior from recruithub_admin.employer_companies v where v.employer_id=p_employer_id for update;
  if not found then raise exception 'RH_COMPANY_NOT_SUBMITTED' using errcode='P0002'; end if;
  if prior.submission_id is distinct from p_expected_submission_id then
    raise exception 'RH_COMPANY_SUBMISSION_CHANGED' using errcode='55000';
  end if;
  if prior.status=p_status and prior.reason=why and prior.decided_by=actor then
    result:=prior;
  else
    update recruithub_admin.employer_companies set status=p_status,reason=why,decided_by=actor,decided_at=now()
      where employer_id=p_employer_id returning * into result;
    insert into recruithub_admin.audit(event_type,target_id,actor_id,reason,details)
      values('employer_verification',p_employer_id,actor,why,
        jsonb_build_object('previous_status',prior.status,'status',p_status,'submission_id',prior.submission_id));
  end if;
  return jsonb_build_object('employer_id',result.employer_id,'status',result.status,
    'reason',result.reason,'decided_by',result.decided_by,'decided_at',result.decided_at);
end
$$;
create or replace function recruithub_admin.accounts(p_limit integer,p_offset integer) returns jsonb
  language plpgsql stable security definer set search_path='' as $$
declare out_rows jsonb;
begin
  perform recruithub_admin.require_admin();
  perform recruithub_admin.validate_page(p_limit,p_offset);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name,x.account_id),'[]'::jsonb) into out_rows
  from (
    select p.id as account_id,p.display_name,p.role,
      case when (p.role='employer' or recruithub_admin.is_owner(p.id)) then coalesce(v.status,'pending') end as verification_status,
      v.reason as verification_note,v.decided_by as verified_by,v.decided_at as verified_at,
      v.company_name,v.company_nip,v.submission_id as company_submission_id,
      coalesce(b.demo_balance,0) as demo_balance
    from public.rh_profiles p
    left join recruithub_admin.employer_companies v on v.employer_id=p.id
    left join recruithub_admin.demo_balances b on b.account_id=p.id
    order by p.display_name,p.id limit p_limit offset p_offset
  ) x;
  return out_rows;
end
$$;
create or replace function recruithub_admin.recruiter_demo_balance() returns bigint
language plpgsql stable security definer set search_path='' as $$
declare current_balance bigint;
begin
  select coalesce(b.demo_balance,0::bigint) into current_balance
  from public.rh_profiles p left join recruithub_admin.demo_balances b on b.account_id=p.id
  where p.id=(select auth.uid()) and (p.role='recruiter' or recruithub_admin.is_owner(p.id));
  if not found then raise exception 'Recruiter access required' using errcode='42501'; end if;
  return current_balance;
end
$$;
create or replace function recruithub_admin.recruiter_demo_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
        result jsonb;
begin
  if actor is null or not exists (
    select 1 from public.rh_profiles p where p.id=actor and (p.role='recruiter' or recruithub_admin.is_owner(p.id))
  ) then
    raise exception 'Recruiter access required' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'created_at', h.created_at,
    'signed_amount', h.signed_amount,
    'balance_after', h.balance_after
  ) order by h.created_at desc, h.request_id desc), '[]'::jsonb) into result
  from (
    select e.created_at, e.signed_amount, e.balance_after, e.request_id
    from recruithub_admin.demo_entries e
    where e.account_id=actor
    order by e.created_at desc, e.request_id desc
    limit 30
  ) h;
  return result;
end
$$;
commit;

/*
Run these assertions only on a disposable database after staging this proposal.
No user is seeded here; these synthetic fixtures are rolled back.
begin;
insert into auth.users(id,email) values
 ('df79d7de-412a-4f4f-b15a-2981a61178d1','owner@example.test'),
 ('df79d7de-412a-4f4f-b15a-2981a61178d2','legacy@example.test');
insert into public.rh_profiles(id,role,display_name) values
 ('df79d7de-412a-4f4f-b15a-2981a61178d1','recruiter','Owner fixture'),
 ('df79d7de-412a-4f4f-b15a-2981a61178d2','employer','Legacy fixture');
insert into recruithub_admin.site_owner(user_id) values ('df79d7de-412a-4f4f-b15a-2981a61178d1');
insert into recruithub_admin.admins(user_id) values ('df79d7de-412a-4f4f-b15a-2981a61178d2');
set local role authenticated;
select set_config('request.jwt.claim.sub','df79d7de-412a-4f4f-b15a-2981a61178d2',true);
do $test$
begin
  if public.rh_owner_access() or public.rh_admin_access() then raise exception 'Legacy member escalated'; end if;
  begin
    perform public.rh_admin_accounts();
    raise exception 'Regular account accessed admin data';
  exception when insufficient_privilege then null; end;
  begin
    update public.rh_profiles set role='recruiter' where id=auth.uid();
    raise exception 'Regular account changed its fixed role';
  exception when insufficient_privilege then null; end;
  begin
    perform public.rh_recruiter_demo_history();
    raise exception 'Non-recruiter accessed recruiter RPC';
  exception when insufficient_privilege then null; end;
end
$test$;
select set_config('request.jwt.claim.sub','df79d7de-412a-4f4f-b15a-2981a61178d1',true);
do $test$
begin
  if not public.rh_owner_access() or not public.rh_admin_access() then raise exception 'Explicit owner denied'; end if;
  perform public.rh_admin_accounts();
  perform public.rh_recruiter_demo_history();
  perform public.rh_employer_company();
  insert into public.rh_jobs(company,city,title,description,reward_pln,openings)
    values('Fictional Company','Test','Owner fixture','Fixture description',1,1);
  begin
    insert into public.rh_jobs(company,city,title,description,reward_pln,openings,status)
      values('Fictional Company','Test','Unverified fixture','Fixture description',1,1,'published');
    raise exception 'Owner bypassed verified-company publication';
  exception when check_violation then
    if sqlerrm<>'RH_EMPLOYER_NOT_VERIFIED' then raise; end if;
  end;
end
$test$;
rollback;
*/
