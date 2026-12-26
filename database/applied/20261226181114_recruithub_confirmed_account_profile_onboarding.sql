create function recruithub_private.rh_launch_guard_profile() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if new.id is distinct from (select auth.uid()) or not exists (
 select 1 from auth.users u where u.id=new.id and u.email_confirmed_at is not null
 and not u.is_anonymous and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 ) then raise exception 'Verified account required' using errcode='42501';end if;
 return new;
end $$;
revoke all on function recruithub_private.rh_launch_guard_profile() from public,anon,authenticated;
create trigger rh_launch_guard_profile before insert on public.rh_profiles for each row execute function recruithub_private.rh_launch_guard_profile();
grant insert(role,display_name) on public.rh_profiles to authenticated;