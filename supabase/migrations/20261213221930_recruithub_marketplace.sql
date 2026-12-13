-- RecruitHub MVP: separate accounts, vacancies, referrals and private history.
-- No stored card details, payments, payouts, or admin self-enrollment.
create schema if not exists recruithub_private;
revoke all on schema recruithub_private from public, anon, authenticated;

create table public.rh_profiles (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('employer','recruiter')),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 100),
  created_at timestamptz not null default now()
);

create table public.rh_jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null default auth.uid() references public.rh_profiles(id) on delete cascade,
  company text not null check (char_length(btrim(company)) between 2 and 120),
  city text not null check (char_length(btrim(city)) between 2 and 100),
  title text not null check (char_length(btrim(title)) between 2 and 140),
  description text not null check (char_length(btrim(description)) between 5 and 4000),
  reward_pln integer not null check (reward_pln between 1 and 100000),
  openings integer not null check (openings between 1 and 1000),
  payout_days integer not null default 14 check (payout_days in (14,21,30)),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rh_jobs_owner_created on public.rh_jobs (employer_id, created_at desc);
create index rh_jobs_published_created on public.rh_jobs (created_at desc) where status='published';

create table public.rh_referrals (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.rh_jobs(id) on delete cascade,
  recruiter_id uuid not null default auth.uid() references public.rh_profiles(id) on delete cascade,
  job_title text not null,
  candidate_name text not null check (char_length(btrim(candidate_name)) between 2 and 140),
  candidate_email text not null check (char_length(candidate_email) <= 254 and candidate_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  candidate_consent boolean not null default false check (candidate_consent),
  consent_recorded_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted','accepted','working','hired','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id,recruiter_id,candidate_email)
);
create index rh_referrals_recruiter_created on public.rh_referrals (recruiter_id,created_at desc);
create index rh_referrals_job_created on public.rh_referrals (job_id,created_at desc);

create table public.rh_referral_events (
  id bigint generated always as identity primary key,
  referral_id uuid not null references public.rh_referrals(id) on delete cascade,
  actor_id uuid references public.rh_profiles(id) on delete set null,
  status text not null check (status in ('submitted','accepted','working','hired','rejected','withdrawn')),
  created_at timestamptz not null default now()
);
create index rh_referral_events_referral_id on public.rh_referral_events (referral_id,id);

create table public.rh_favorites (
  recruiter_id uuid not null default auth.uid() references public.rh_profiles(id) on delete cascade,
  job_id uuid not null references public.rh_jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (recruiter_id,job_id)
);
create index rh_favorites_job_id on public.rh_favorites (job_id);

alter table public.rh_profiles enable row level security;
alter table public.rh_jobs enable row level security;
alter table public.rh_referrals enable row level security;
alter table public.rh_referral_events enable row level security;
alter table public.rh_favorites enable row level security;

revoke all on public.rh_profiles, public.rh_jobs, public.rh_referrals, public.rh_referral_events, public.rh_favorites from public, anon, authenticated;
grant select on public.rh_profiles, public.rh_jobs, public.rh_referrals, public.rh_referral_events, public.rh_favorites to authenticated;
grant insert (role,display_name), update (display_name) on public.rh_profiles to authenticated;
grant insert (company,city,title,description,reward_pln,openings,payout_days,status),
      update (company,city,title,description,reward_pln,openings,payout_days,status) on public.rh_jobs to authenticated;
grant insert (job_id,candidate_name,candidate_email,candidate_consent), update (status) on public.rh_referrals to authenticated;
grant insert (job_id), delete on public.rh_favorites to authenticated;

create policy rh_profile_read_self on public.rh_profiles for select to authenticated using (id=(select auth.uid()));
create policy rh_profile_create_self on public.rh_profiles for insert to authenticated with check (id=(select auth.uid()));
create policy rh_profile_edit_self on public.rh_profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));

create policy rh_jobs_read on public.rh_jobs for select to authenticated using (
  employer_id=(select auth.uid()) or (
    status='published' and (select role from public.rh_profiles where id=(select auth.uid()))='recruiter'
  )
);
create policy rh_jobs_create on public.rh_jobs for insert to authenticated with check (
  employer_id=(select auth.uid()) and status in ('draft','published')
  and (select role from public.rh_profiles where id=(select auth.uid()))='employer'
);
create policy rh_jobs_edit on public.rh_jobs for update to authenticated using (
  employer_id=(select auth.uid()) and (select role from public.rh_profiles where id=(select auth.uid()))='employer'
) with check (employer_id=(select auth.uid()));

create policy rh_referrals_read on public.rh_referrals for select to authenticated using (
  recruiter_id=(select auth.uid())
  or exists(select 1 from public.rh_jobs j where j.id=job_id and j.employer_id=(select auth.uid()))
);
create policy rh_referrals_create on public.rh_referrals for insert to authenticated with check (
  recruiter_id=(select auth.uid()) and status='submitted' and candidate_consent
  and (select role from public.rh_profiles where id=(select auth.uid()))='recruiter'
  and exists(select 1 from public.rh_jobs j where j.id=job_id and j.status='published')
);
create policy rh_referrals_step on public.rh_referrals for update to authenticated using (
  recruiter_id=(select auth.uid())
  or exists(select 1 from public.rh_jobs j where j.id=job_id and j.employer_id=(select auth.uid()))
) with check (
  recruiter_id=(select auth.uid())
  or exists(select 1 from public.rh_jobs j where j.id=job_id and j.employer_id=(select auth.uid()))
);
create policy rh_events_read on public.rh_referral_events for select to authenticated using (
  exists(select 1 from public.rh_referrals r where r.id=referral_id)
);
create policy rh_favorites_read on public.rh_favorites for select to authenticated using (recruiter_id=(select auth.uid()));
create policy rh_favorites_save on public.rh_favorites for insert to authenticated with check (
  recruiter_id=(select auth.uid()) and (select role from public.rh_profiles where id=(select auth.uid()))='recruiter'
  and exists(select 1 from public.rh_jobs j where j.id=job_id and j.status='published')
);
create policy rh_favorites_remove on public.rh_favorites for delete to authenticated using (recruiter_id=(select auth.uid()));

create function recruithub_private.touch_job() returns trigger
  language plpgsql set search_path='' as $$
begin
  if old.status='archived' and new.status<>old.status then
    raise exception 'An archived vacancy cannot be reopened' using errcode='23514';
  end if;
  if old.status='published' and new.status='draft' then
    raise exception 'A published vacancy can only be archived' using errcode='23514';
  end if;
  new.updated_at := now();
  return new;
end $$;

create function recruithub_private.prepare_referral() returns trigger
  language plpgsql set search_path='' as $$
begin
  select title into new.job_title from public.rh_jobs where id=new.job_id and status='published';
  if not found then
    raise exception 'Vacancy unavailable' using errcode='23514';
  end if;
  new.candidate_email := lower(btrim(new.candidate_email));
  return new;
end $$;

create function recruithub_private.step_referral() returns trigger
  language plpgsql set search_path='' as $$
declare actor uuid := (select auth.uid());
begin
  if new.status=old.status then return new; end if;
  if old.recruiter_id=actor and old.status='submitted' and new.status='withdrawn' then
    new.updated_at := now(); return new;
  end if;
  if exists(select 1 from public.rh_jobs j where j.id=old.job_id and j.employer_id=actor)
    and (case old.status
      when 'submitted' then new.status in ('accepted','rejected')
      when 'accepted' then new.status in ('working','rejected')
      when 'working' then new.status in ('hired','rejected')
      else false end) then
    new.updated_at := now(); return new;
  end if;
  raise exception 'Invalid status transition' using errcode='23514';
end $$;

-- Only the trigger appends history. No browser role can execute this function directly.
create function recruithub_private.log_referral() returns trigger
  language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into public.rh_referral_events(referral_id,actor_id,status) values(new.id,auth.uid(),new.status);
  elsif new.status is distinct from old.status then
    insert into public.rh_referral_events(referral_id,actor_id,status) values(new.id,auth.uid(),new.status);
  end if;
  return null;
end $$;

revoke all on all functions in schema recruithub_private from public, anon, authenticated;
create trigger rh_touch_job before update on public.rh_jobs for each row execute function recruithub_private.touch_job();
create trigger rh_prepare_referral before insert on public.rh_referrals for each row execute function recruithub_private.prepare_referral();
create trigger rh_step_referral before update of status on public.rh_referrals for each row execute function recruithub_private.step_referral();
create trigger rh_log_referral after insert or update of status on public.rh_referrals for each row execute function recruithub_private.log_referral();
