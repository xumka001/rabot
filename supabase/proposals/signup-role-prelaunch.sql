-- Review/test only. Apply in isolated staging first. Requires confirmed-email-only signup.
-- Signup metadata is an initial preference, never an authorization claim.
begin;
create or replace function recruithub_private.provision_signup_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  selected_role text := new.raw_user_meta_data ->> 'rh_signup_role';
  selected_name text := pg_catalog.btrim(new.raw_user_meta_data ->> 'rh_signup_name');
begin
  if new.invited_at is not null or new.is_anonymous or new.email is null then
    return new;
  end if;
  -- Leave operator-provisioned identities without signup fields untouched.
  if selected_role is null and selected_name is null then
    return new;
  end if;
  if selected_role is null or selected_role not in ('employer','recruiter')
     or selected_name is null or pg_catalog.char_length(selected_name) not between 2 and 100 then
    raise exception 'Invalid RecruitHub signup profile';
  end if;
  insert into public.rh_profiles (id, role, display_name) values (new.id, selected_role, selected_name);
  return new;
end;
$$;
revoke all on function recruithub_private.provision_signup_profile() from public, anon, authenticated;
drop trigger if exists rh_provision_signup_profile on auth.users;
create trigger rh_provision_signup_profile
after insert on auth.users for each row execute function recruithub_private.provision_signup_profile();
commit;
