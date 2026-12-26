-- Reviewed additive account schema; existing tables unchanged.
begin;
-- Deliberately fail if the expected legacy interfaces do not exist.
do $$ begin
 if to_regclass('public.rh_profiles') is null or to_regprocedure('public.rh_owner_access()') is null then
   raise exception 'RecruitHub schema preflight required';
 end if;
end $$;
create table public.rh_launch_admin_roles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now()
);
alter table public.rh_launch_admin_roles enable row level security;
revoke all on public.rh_launch_admin_roles from public, anon, authenticated;
grant select on public.rh_launch_admin_roles to authenticated;
grant insert(user_id),delete on public.rh_launch_admin_roles to authenticated;
create policy rh_launch_admin_roles_read on public.rh_launch_admin_roles for select to authenticated
 using (user_id=(select auth.uid()) or (select public.rh_owner_access()) is true);
create policy rh_launch_admin_roles_grant on public.rh_launch_admin_roles for insert to authenticated
 with check ((select auth.uid()) is not null and (select public.rh_owner_access()) is true);
create policy rh_launch_admin_roles_revoke on public.rh_launch_admin_roles for delete to authenticated
 using ((select auth.uid()) is not null and (select public.rh_owner_access()) is true);

create function public.rh_launch_admin_access() returns boolean language sql stable security invoker
 set search_path='' as $$
 select (select auth.uid()) is not null and
 (coalesce(public.rh_owner_access(),false) or exists(select 1 from public.rh_launch_admin_roles where user_id=(select auth.uid())));
 $$;
revoke all on function public.rh_launch_admin_access() from public,anon;
grant execute on function public.rh_launch_admin_access() to authenticated;

create function public.rh_launch_valid_nip(n text) returns boolean language sql immutable security invoker set search_path='' as $$
 select case when n ~ '^[1-9][0-9]{9}$' and n !~ '^([0-9])\1{9}$' then
 ((substr(n,1,1)::int*6+substr(n,2,1)::int*5+substr(n,3,1)::int*7+substr(n,4,1)::int*2+
 substr(n,5,1)::int*3+substr(n,6,1)::int*4+substr(n,7,1)::int*5+substr(n,8,1)::int*6+
 substr(n,9,1)::int*7)%11)=substr(n,10,1)::int else false end;
 $$;
revoke all on function public.rh_launch_valid_nip(text) from public,anon;
grant execute on function public.rh_launch_valid_nip(text) to authenticated;

create table public.rh_launch_account_details (
 user_id uuid primary key references auth.users(id) on delete cascade,
 contact_name text not null check (char_length(btrim(contact_name)) between 2 and 120),
 phone text check(phone is null or phone ~ '^\+?[0-9]{7,15}$'),
 recruiter_nip text check(recruiter_nip is null or public.rh_launch_valid_nip(recruiter_nip)),
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.rh_launch_account_details enable row level security;
revoke all on public.rh_launch_account_details from public,anon,authenticated;
grant select on public.rh_launch_account_details to authenticated;
grant insert(user_id,contact_name,phone,recruiter_nip),update(contact_name,phone,recruiter_nip) on public.rh_launch_account_details to authenticated;

create function public.rh_launch_touch_details() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.contact_name is distinct from old.contact_name or new.phone is distinct from old.phone
 or new.recruiter_nip is distinct from old.recruiter_nip then new.updated_at=clock_timestamp(); end if;
 return new;
end $$;
revoke all on function public.rh_launch_touch_details() from public,anon,authenticated;
create trigger rh_launch_touch_details before update on public.rh_launch_account_details
 for each row execute function public.rh_launch_touch_details();

create policy rh_launch_details_read on public.rh_launch_account_details for select to authenticated
 using(user_id=(select auth.uid()));
create policy rh_launch_details_insert on public.rh_launch_account_details for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.rh_profiles p
 where p.id=(select auth.uid()) and p.role::text in ('employer','recruiter')
 and (recruiter_nip is null or p.role::text='recruiter')));
create policy rh_launch_details_update on public.rh_launch_account_details for update to authenticated
 using(user_id=(select auth.uid()))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.rh_profiles p
 where p.id=(select auth.uid()) and p.role::text in ('employer','recruiter')
 and (recruiter_nip is null or p.role::text='recruiter')));

-- Immutable review decision history is tied to the exact version submitted.
-- Access to the queue alone does not grant access to existing candidates/jobs.
create table public.rh_launch_account_reviews (
 user_id uuid not null references auth.users(id) on delete cascade,
 details_updated_at timestamptz not null,
 requested_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','verified','rejected')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 primary key(user_id,details_updated_at)
);
create index rh_launch_reviews_status on public.rh_launch_account_reviews(status,requested_at);
create index rh_launch_reviews_reviewer on public.rh_launch_account_reviews(reviewed_by) where reviewed_by is not null;
alter table public.rh_launch_account_reviews enable row level security;
revoke all on public.rh_launch_account_reviews from public,anon,authenticated;
grant select on public.rh_launch_account_reviews to authenticated;
grant insert(user_id,details_updated_at),update(status) on public.rh_launch_account_reviews to authenticated;
create policy rh_launch_reviews_read on public.rh_launch_account_reviews for select to authenticated
 using(user_id=(select auth.uid()) or (select public.rh_launch_admin_access()) is true);
create policy rh_launch_reviews_submit on public.rh_launch_account_reviews for insert to authenticated
 with check(user_id=(select auth.uid()) and status='pending');
-- Keep cross-table validation in an invoker trigger, not in mutually recursive RLS policies.
create function public.rh_launch_review_submit() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.user_id is distinct from (select auth.uid()) or not exists(
 select 1 from public.rh_launch_account_details d where d.user_id=new.user_id and d.updated_at=new.details_updated_at)
 then raise exception 'Profile version not available' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function public.rh_launch_review_submit() from public,anon,authenticated;
create trigger rh_launch_review_submit before insert on public.rh_launch_account_reviews
 for each row execute function public.rh_launch_review_submit();
create policy rh_launch_reviews_resolve on public.rh_launch_account_reviews for update to authenticated
 using((select public.rh_launch_admin_access()) is true and status='pending' and user_id<>(select auth.uid()))
 with check((select public.rh_launch_admin_access()) is true and status in ('verified','rejected')
 and reviewed_by=(select auth.uid()) and user_id<>(select auth.uid()));

create policy rh_launch_details_review on public.rh_launch_account_details for select to authenticated
 using((select public.rh_launch_admin_access()) is true and exists(
 select 1 from public.rh_launch_account_reviews r where r.user_id=rh_launch_account_details.user_id
 and r.details_updated_at=rh_launch_account_details.updated_at and r.status='pending'));

create function public.rh_launch_review_stamp() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.status<>'pending' or new.status not in ('verified','rejected')
    or old.user_id=(select auth.uid()) then raise exception 'Review not allowed'; end if;
 -- An edited profile cannot be verified using an earlier review.
 if new.status='verified' and not exists(select 1 from public.rh_launch_account_details d
   where d.user_id=old.user_id and d.updated_at=old.details_updated_at) then raise exception 'Profile changed'; end if;
 new.reviewed_by=auth.uid(); new.reviewed_at=clock_timestamp(); return new;
end $$;
revoke all on function public.rh_launch_review_stamp() from public,anon,authenticated;
create trigger rh_launch_review_stamp before update on public.rh_launch_account_reviews
 for each row execute function public.rh_launch_review_stamp();

-- No full IBAN, bank token, balances, or provider identifiers are exposed.
-- Values are system-written only after payment-provider onboarding and verification.
create table public.rh_launch_payout_status(
 user_id uuid primary key references auth.users(id) on delete cascade,
 state text not null check(state in ('pending','verified','restricted')),
 iban_last4 text check(iban_last4 is null or iban_last4 ~ '^[0-9]{4}$'),
 updated_at timestamptz not null default now()
);
alter table public.rh_launch_payout_status enable row level security;
revoke all on public.rh_launch_payout_status from public,anon,authenticated;
grant select on public.rh_launch_payout_status to authenticated;
grant select,insert,update on public.rh_launch_payout_status to service_role;
create policy rh_launch_payout_self on public.rh_launch_payout_status for select to authenticated
 using(user_id=(select auth.uid()));
commit;
