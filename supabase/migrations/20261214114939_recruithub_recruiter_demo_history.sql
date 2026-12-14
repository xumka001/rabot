-- Sandbox only: expose only the current recruiter's fictional DEMO point history.
create index rh_demo_entries_account_history
  on recruithub_admin.demo_entries (account_id, created_at desc, request_id desc);

create function recruithub_admin.recruiter_demo_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
        result jsonb;
begin
  if actor is null or not exists (
    select 1 from public.rh_profiles p where p.id=actor and p.role='recruiter'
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

create function public.rh_recruiter_demo_history() returns jsonb
language sql stable security invoker set search_path='' as $$
  select recruithub_admin.recruiter_demo_history()
$$;

revoke all on function recruithub_admin.recruiter_demo_history(), public.rh_recruiter_demo_history()
  from public, anon, authenticated, service_role;
grant execute on function recruithub_admin.recruiter_demo_history(), public.rh_recruiter_demo_history()
  to authenticated;
