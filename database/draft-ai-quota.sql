-- DRAFT ONLY: apply to an isolated database after preflight.
begin;
create table public.rh_launch_ai_quota(
 user_id uuid primary key references auth.users(id) on delete cascade,
 day_utc date not null,
 request_count integer not null check(request_count between 1 and 10)
);
alter table public.rh_launch_ai_quota enable row level security;
revoke all on public.rh_launch_ai_quota from public,anon,authenticated;
grant select,insert,update on public.rh_launch_ai_quota to service_role;
create function public.rh_launch_ai_take_quota(p_user_id uuid) returns boolean language plpgsql security invoker
 set search_path='' as $$
declare today date := (now() at time zone 'UTC')::date; changed integer;
begin
 insert into public.rh_launch_ai_quota as q(user_id,day_utc,request_count)
 values (p_user_id,today,1)
 on conflict (user_id) do update set day_utc=today,
 request_count=case when q.day_utc=today then q.request_count+1 else 1 end
 where q.day_utc<>today or q.request_count<10;
 get diagnostics changed=row_count;
 return changed=1;
end $$;
revoke all on function public.rh_launch_ai_take_quota(uuid) from public,anon,authenticated;
grant execute on function public.rh_launch_ai_take_quota(uuid) to service_role;
commit;
