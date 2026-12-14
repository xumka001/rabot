create function recruithub_admin.recruiter_demo_balance() returns bigint
language plpgsql stable security definer set search_path='' as $$
declare current_balance bigint;
begin
  select coalesce(b.demo_balance,0::bigint) into current_balance
  from public.rh_profiles p left join recruithub_admin.demo_balances b on b.account_id=p.id
  where p.id=(select auth.uid()) and p.role='recruiter';
  if not found then raise exception 'Recruiter access required' using errcode='42501'; end if;
  return current_balance;
end
$$;
create function public.rh_recruiter_demo_balance() returns bigint
language sql stable security invoker set search_path='' as $$
  select recruithub_admin.recruiter_demo_balance()
$$;
revoke all on function recruithub_admin.recruiter_demo_balance(), public.rh_recruiter_demo_balance() from public, anon, authenticated, service_role;
grant execute on function recruithub_admin.recruiter_demo_balance(), public.rh_recruiter_demo_balance() to authenticated;
