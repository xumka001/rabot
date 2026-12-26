create table public.rh_launch_identity_status(
 user_id uuid primary key references auth.users(id) on delete cascade,
 state text not null check(state in ('pending','verified','needs_input','rejected','expired')),
 checked_at timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.rh_launch_identity_status enable row level security;
revoke all on public.rh_launch_identity_status from public,anon,authenticated;
grant select on public.rh_launch_identity_status to authenticated;
grant select,insert,update on public.rh_launch_identity_status to service_role;
create policy rh_launch_identity_self on public.rh_launch_identity_status for select to authenticated using(user_id=(select auth.uid()));