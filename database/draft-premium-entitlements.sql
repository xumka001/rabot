-- DRAFT ONLY. Do not apply without reviewing existing tables and provider model.
begin;
create table public.rh_launch_premium_entitlements(
 user_id uuid primary key references auth.users(id) on delete cascade,
 status text not null check(status in ('active','past_due','canceled','inactive')),
 active_until timestamptz,
 updated_at timestamptz not null default now(),
 check(status<>'active' or active_until is not null)
);
alter table public.rh_launch_premium_entitlements enable row level security;
revoke all on public.rh_launch_premium_entitlements from public,anon,authenticated;
grant select on public.rh_launch_premium_entitlements to authenticated;
grant select,insert,update on public.rh_launch_premium_entitlements to service_role;
create policy rh_launch_premium_self on public.rh_launch_premium_entitlements for select to authenticated
 using (user_id=(select auth.uid()));
-- Minimal webhooks inbox. Do not store card/IBAN details or full payloads.
create table public.rh_launch_provider_events(
 provider text not null,
 event_id text not null,
 event_type text not null,
 received_at timestamptz not null default now(),
 processed_at timestamptz,
 primary key(provider,event_id)
);
alter table public.rh_launch_provider_events enable row level security;
revoke all on public.rh_launch_provider_events from public,anon,authenticated;
grant select,insert,update on public.rh_launch_provider_events to service_role;
commit;
