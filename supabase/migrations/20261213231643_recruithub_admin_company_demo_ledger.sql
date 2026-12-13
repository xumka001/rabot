-- RecruitHub private admin MVP. This ledger records fictional DEMO credits only.
-- Do not apply to a live/production project without revisiting scope and approval.
create schema recruithub_admin;
revoke all on schema recruithub_admin from public, anon, authenticated, service_role;
grant usage on schema recruithub_admin to authenticated;

create table recruithub_admin.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
-- Only name and Polish NIP are requested; do not collect passport or bank details.
create table recruithub_admin.employer_companies (
  employer_id uuid primary key references public.rh_profiles(id) on delete cascade,
  company_name text not null check (length(btrim(company_name)) between 2 and 120),
  company_nip text not null check (company_nip ~ '^[0-9]{10}$'),
  submitted_at timestamptz not null default now(),
  submission_id uuid not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reason text,
  decided_by uuid,
  decided_at timestamptz,
  check (
    (status='pending' and reason is null and decided_by is null and decided_at is null)
    or (status in ('verified','rejected') and reason is not null
      and length(btrim(reason)) between 4 and 500 and decided_by is not null and decided_at is not null)
  )
);
create table recruithub_admin.demo_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  operation text not null check (operation in ('credit', 'debit')),
  amount integer not null check (amount between 1 and 1000000),
  reason text not null check (length(btrim(reason)) between 4 and 500),
  idempotency_key uuid not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by uuid not null,
  requested_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_reason text,
  unique(requested_by,idempotency_key),
  check (
    (status='pending' and reviewed_by is null and reviewed_at is null and review_reason is null)
    or (status in ('approved','rejected') and reviewed_by is not null and reviewed_at is not null
      and review_reason is not null and length(btrim(review_reason)) between 4 and 500)
  )
);
create index rh_admin_demo_requests_newest on recruithub_admin.demo_requests (requested_at desc,id);
create table recruithub_admin.demo_balances (
  account_id uuid primary key,
  demo_balance bigint not null default 0 check (demo_balance between 0 and 1000000000)
);
create table recruithub_admin.demo_entries (
  request_id uuid primary key references recruithub_admin.demo_requests(id),
  account_id uuid not null,
  signed_amount integer not null check (signed_amount between -1000000 and 1000000 and signed_amount<>0),
  balance_after bigint not null check (balance_after between 0 and 1000000000),
  applied_by uuid not null,
  created_at timestamptz not null default now()
);
create table recruithub_admin.audit (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('company_submitted','employer_verification','demo_requested','demo_approved','demo_rejected')),
  target_id uuid not null,
  request_id uuid references recruithub_admin.demo_requests(id),
  actor_id uuid not null,
  reason text not null check (length(btrim(reason)) between 4 and 500),
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index rh_admin_audit_request on recruithub_admin.audit(request_id);
alter table recruithub_admin.admins enable row level security;
alter table recruithub_admin.employer_companies enable row level security;
alter table recruithub_admin.demo_requests enable row level security;
alter table recruithub_admin.demo_balances enable row level security;
alter table recruithub_admin.demo_entries enable row level security;
alter table recruithub_admin.audit enable row level security;
revoke all on all tables in schema recruithub_admin from public, anon, authenticated, service_role;
revoke all on all sequences in schema recruithub_admin from public, anon, authenticated, service_role;

create function recruithub_admin.block_history_mutation() returns trigger
  language plpgsql set search_path='' as $$
begin
  raise exception 'RecruitHub demo history is append-only' using errcode='55000';
end
$$;
create trigger rh_demo_entries_append_only before update or delete or truncate
  on recruithub_admin.demo_entries for each statement execute function recruithub_admin.block_history_mutation();
create trigger rh_admin_audit_append_only before update or delete or truncate
  on recruithub_admin.audit for each statement execute function recruithub_admin.block_history_mutation();

create function recruithub_admin.has_admin_access() returns boolean
  language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from recruithub_admin.admins a where a.user_id=(select auth.uid())
  )
$$;
create function recruithub_admin.require_admin() returns uuid
  language plpgsql stable security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null or not recruithub_admin.has_admin_access() then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  return actor;
end
$$;
create function recruithub_admin.validate_reason(p_reason text) returns text
  language plpgsql immutable set search_path='' as $$
begin
  if p_reason is null or length(btrim(p_reason)) not between 4 and 500 then
    raise exception 'Reason must contain 4–500 characters' using errcode='22023';
  end if;
  return btrim(p_reason);
end
$$;
create function recruithub_admin.validate_page(p_limit integer,p_offset integer) returns void
  language plpgsql immutable set search_path='' as $$
begin
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'Invalid pagination' using errcode='22023';
  end if;
end
$$;

create function recruithub_admin.accounts(p_limit integer,p_offset integer) returns jsonb
  language plpgsql stable security definer set search_path='' as $$
declare out_rows jsonb;
begin
  perform recruithub_admin.require_admin();
  perform recruithub_admin.validate_page(p_limit,p_offset);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.display_name,x.account_id),'[]'::jsonb) into out_rows
  from (
    select p.id as account_id,p.display_name,p.role,
      case when p.role='employer' then coalesce(v.status,'pending') end as verification_status,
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

create function recruithub_admin.require_employer() returns uuid
  language plpgsql stable security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null or not exists(select 1 from public.rh_profiles p where p.id=actor and p.role='employer') then
    raise exception 'Employer access required' using errcode='42501';
  end if;
  return actor;
end
$$;
create function recruithub_admin.company_json(p_company recruithub_admin.employer_companies) returns jsonb
  language sql stable set search_path='' as $$
  select case when p_company.employer_id is null then null else jsonb_build_object(
    'company_name',p_company.company_name,'company_nip',p_company.company_nip,
    'submitted_at',p_company.submitted_at,'verification_status',p_company.status,
    'verification_note',p_company.reason,'verified_at',p_company.decided_at
  ) end
$$;
create function recruithub_admin.employer_company() returns jsonb
  language plpgsql stable security definer set search_path='' as $$
declare actor uuid := recruithub_admin.require_employer();
        record_row recruithub_admin.employer_companies;
begin
  select * into record_row from recruithub_admin.employer_companies c where c.employer_id=actor;
  return recruithub_admin.company_json(record_row);
end
$$;
create function recruithub_admin.submit_employer_company(p_legal_name text,p_nip text) returns jsonb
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
  perform 1 from public.rh_profiles p where p.id=actor and p.role='employer' for update;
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
create function recruithub_admin.set_employer_verification(p_employer_id uuid,p_status text,p_reason text,p_expected_submission_id uuid) returns jsonb
  language plpgsql security definer set search_path='' as $$
declare actor uuid := recruithub_admin.require_admin();
        why text := recruithub_admin.validate_reason(p_reason);
        prior recruithub_admin.employer_companies;
        result recruithub_admin.employer_companies;
begin
  if p_employer_id is null or p_status is null or p_status not in ('verified','rejected') then
    raise exception 'Invalid employer verification' using errcode='22023';
  end if;
  perform 1 from public.rh_profiles p where p.id=p_employer_id and p.role='employer' for key share;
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

-- Leave existing published vacancies alone. A first/new publication or a
-- different company name on a published vacancy must match current verification.
create function recruithub_admin.guard_job_company() returns trigger
  language plpgsql security definer set search_path='' as $$
declare needs_check boolean;
        company recruithub_admin.employer_companies;
begin
  if new.status<>'published' then return new; end if;
  if tg_op='INSERT' then
    needs_check:=true;
  else
    needs_check:=old.status<>'published' or new.company is distinct from old.company;
  end if;
  if not needs_check then return new; end if;
  select * into company from recruithub_admin.employer_companies c
    where c.employer_id=new.employer_id for share;
  if not found or company.status<>'verified' then
    raise exception 'RH_EMPLOYER_NOT_VERIFIED' using errcode='23514';
  end if;
  if lower(btrim(new.company)) is distinct from lower(btrim(company.company_name)) then
    raise exception 'RH_COMPANY_NAME_MISMATCH' using errcode='23514';
  end if;
  new.company:=company.company_name;
  return new;
end
$$;
create trigger rh_gate_verified_job_company before insert or update of status,company on public.rh_jobs
  for each row execute function recruithub_admin.guard_job_company();

create function recruithub_admin.create_demo_request(p_account_id uuid,p_operation text,p_amount integer,p_reason text,p_idempotency_key uuid) returns jsonb
  language plpgsql security definer set search_path='' as $$
declare actor uuid := recruithub_admin.require_admin();
        why text := recruithub_admin.validate_reason(p_reason);
        result recruithub_admin.demo_requests;
begin
  if p_account_id is null or p_idempotency_key is null or p_operation is null
    or p_operation not in ('credit','debit') or p_amount is null or p_amount not between 1 and 1000000 then
    raise exception 'Invalid demo operation' using errcode='22023';
  end if;
  if not exists(select 1 from public.rh_profiles p where p.id=p_account_id) then
    raise exception 'Account not found' using errcode='P0002';
  end if;
  insert into recruithub_admin.demo_requests(account_id,operation,amount,reason,idempotency_key,requested_by)
    values(p_account_id,p_operation,p_amount,why,p_idempotency_key,actor)
  on conflict (requested_by,idempotency_key) do nothing returning * into result;
  if found then
    insert into recruithub_admin.audit(event_type,target_id,request_id,actor_id,reason,details)
      values('demo_requested',p_account_id,result.id,actor,why,
        jsonb_build_object('operation',p_operation,'amount',p_amount,'unit','demo_points'));
  else
    select * into strict result from recruithub_admin.demo_requests r
      where r.requested_by=actor and r.idempotency_key=p_idempotency_key;
    if (result.account_id,result.operation,result.amount,result.reason)
         is distinct from (p_account_id,p_operation,p_amount,why) then
      raise exception 'Idempotency key conflicts with a previous request' using errcode='22023';
    end if;
  end if;
  return to_jsonb(result)-'idempotency_key';
end
$$;

create function recruithub_admin.review_demo_request(p_request_id uuid,p_decision text,p_reason text) returns jsonb
  language plpgsql security definer set search_path='' as $$
declare actor uuid := recruithub_admin.require_admin();
        why text := recruithub_admin.validate_reason(p_reason);
        result recruithub_admin.demo_requests;
        outcome text;
        delta integer;
        balance bigint;
begin
  if p_request_id is null or p_decision is null or p_decision not in ('approve','reject') then
    raise exception 'Invalid demo review' using errcode='22023';
  end if;
  outcome := case p_decision when 'approve' then 'approved' else 'rejected' end;
  select * into result from recruithub_admin.demo_requests r where r.id=p_request_id for update;
  if not found then raise exception 'Demo request not found' using errcode='P0002'; end if;
  if result.status<>'pending' then
    if result.status=outcome and result.reviewed_by=actor and result.review_reason=why then
      return to_jsonb(result)-'idempotency_key';
    end if;
    raise exception 'Demo request already reviewed' using errcode='55000';
  end if;
  if outcome='approved' then
    perform 1 from public.rh_profiles p where p.id=result.account_id for key share;
    if not found then raise exception 'Account not found' using errcode='P0002'; end if;
    delta := case result.operation when 'credit' then result.amount else -result.amount end;
    insert into recruithub_admin.demo_balances(account_id) values(result.account_id)
      on conflict (account_id) do nothing;
    update recruithub_admin.demo_balances b set demo_balance=b.demo_balance+delta
      where b.account_id=result.account_id and b.demo_balance+delta between 0 and 1000000000
      returning b.demo_balance into balance;
    if not found then raise exception 'Demo balance would exceed limits' using errcode='23514'; end if;
    insert into recruithub_admin.demo_entries(request_id,account_id,signed_amount,balance_after,applied_by)
      values(result.id,result.account_id,delta,balance,actor);
  end if;
  update recruithub_admin.demo_requests r
    set status=outcome,reviewed_by=actor,reviewed_at=now(),review_reason=why
    where r.id=p_request_id returning * into result;
  insert into recruithub_admin.audit(event_type,target_id,request_id,actor_id,reason,details)
    values('demo_'||outcome,result.account_id,result.id,actor,why,
      jsonb_build_object('operation',result.operation,'amount',result.amount,'unit','demo_points','balance_after',balance));
  return to_jsonb(result)-'idempotency_key';
end
$$;

create function recruithub_admin.demo_requests(p_limit integer,p_offset integer) returns jsonb
  language plpgsql stable security definer set search_path='' as $$
declare out_rows jsonb;
begin
  perform recruithub_admin.require_admin();
  perform recruithub_admin.validate_page(p_limit,p_offset);
  select coalesce(jsonb_agg(to_jsonb(x)-'idempotency_key' order by x.requested_at desc,x.id),'[]'::jsonb) into out_rows
  from (select * from recruithub_admin.demo_requests r order by r.requested_at desc,r.id limit p_limit offset p_offset) x;
  return out_rows;
end
$$;
create function recruithub_admin.audit_events(p_limit integer,p_offset integer) returns jsonb
  language plpgsql stable security definer set search_path='' as $$
declare out_rows jsonb;
begin
  perform recruithub_admin.require_admin();
  perform recruithub_admin.validate_page(p_limit,p_offset);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc),'[]'::jsonb) into out_rows
  from (select * from recruithub_admin.audit a order by a.id desc limit p_limit offset p_offset) x;
  return out_rows;
end
$$;

-- Public Data API wrappers are invoker functions. Privileged implementations are
-- never in an exposed schema. Keep recruithub_admin out of the exposed schema list.
create function public.rh_employer_company() returns jsonb
  language sql stable security invoker set search_path='' as $$
  select recruithub_admin.employer_company()
$$;
create function public.rh_submit_employer_company(p_legal_name text,p_nip text) returns jsonb
  language sql security invoker set search_path='' as $$
  select recruithub_admin.submit_employer_company(p_legal_name,p_nip)
$$;
create function public.rh_admin_access() returns boolean
  language sql stable security invoker set search_path='' as $$
  select recruithub_admin.has_admin_access()
$$;
create function public.rh_admin_accounts(p_limit integer default 50,p_offset integer default 0) returns jsonb
  language sql stable security invoker set search_path='' as $$
  select recruithub_admin.accounts(p_limit,p_offset)
$$;
create function public.rh_admin_set_employer_verification(p_employer_id uuid,p_status text,p_reason text,p_expected_submission_id uuid) returns jsonb
  language sql security invoker set search_path='' as $$
  select recruithub_admin.set_employer_verification(p_employer_id,p_status,p_reason,p_expected_submission_id)
$$;
create function public.rh_admin_create_demo_request(p_account_id uuid,p_operation text,p_amount integer,p_reason text,p_idempotency_key uuid) returns jsonb
  language sql security invoker set search_path='' as $$
  select recruithub_admin.create_demo_request(p_account_id,p_operation,p_amount,p_reason,p_idempotency_key)
$$;
create function public.rh_admin_review_demo_request(p_request_id uuid,p_decision text,p_reason text) returns jsonb
  language sql security invoker set search_path='' as $$
  select recruithub_admin.review_demo_request(p_request_id,p_decision,p_reason)
$$;
create function public.rh_admin_demo_requests(p_limit integer default 50,p_offset integer default 0) returns jsonb
  language sql stable security invoker set search_path='' as $$
  select recruithub_admin.demo_requests(p_limit,p_offset)
$$;
create function public.rh_admin_audit(p_limit integer default 50,p_offset integer default 0) returns jsonb
  language sql stable security invoker set search_path='' as $$
  select recruithub_admin.audit_events(p_limit,p_offset)
$$;

revoke all on all functions in schema recruithub_admin from public, anon, authenticated, service_role;
grant execute on function recruithub_admin.employer_company(),recruithub_admin.submit_employer_company(text,text),
  recruithub_admin.has_admin_access(),
  recruithub_admin.accounts(integer,integer),
  recruithub_admin.set_employer_verification(uuid,text,text,uuid),
  recruithub_admin.create_demo_request(uuid,text,integer,text,uuid),
  recruithub_admin.review_demo_request(uuid,text,text),
  recruithub_admin.demo_requests(integer,integer),
  recruithub_admin.audit_events(integer,integer) to authenticated;
revoke all on function public.rh_employer_company(),public.rh_submit_employer_company(text,text),
  public.rh_admin_access(),public.rh_admin_accounts(integer,integer),
  public.rh_admin_set_employer_verification(uuid,text,text,uuid),
  public.rh_admin_create_demo_request(uuid,text,integer,text,uuid),
  public.rh_admin_review_demo_request(uuid,text,text),
  public.rh_admin_demo_requests(integer,integer),public.rh_admin_audit(integer,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.rh_employer_company(),public.rh_submit_employer_company(text,text),
  public.rh_admin_access(),public.rh_admin_accounts(integer,integer),
  public.rh_admin_set_employer_verification(uuid,text,text,uuid),
  public.rh_admin_create_demo_request(uuid,text,integer,text,uuid),
  public.rh_admin_review_demo_request(uuid,text,text),
  public.rh_admin_demo_requests(integer,integer),public.rh_admin_audit(integer,integer) to authenticated;
