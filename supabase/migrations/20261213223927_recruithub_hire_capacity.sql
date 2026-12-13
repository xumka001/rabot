-- Preserve vacancy capacity even if different sessions confirm hires concurrently.
alter table public.rh_jobs add column hired_count integer not null default 0;
update public.rh_jobs j set hired_count=x.n from (
  select job_id,count(*)::integer n from public.rh_referrals where status='hired' group by job_id
) x where x.job_id=j.id;
alter table public.rh_jobs add constraint rh_hires_within_openings check (hired_count between 0 and openings);

create function recruithub_private.update_hire_capacity() returns trigger
  language plpgsql security definer set search_path='' as $$
declare job uuid; delta integer := 0;
begin
  if tg_op='DELETE' then
    job:=old.job_id;
    if old.status='hired' then delta:=-1; end if;
  elsif tg_op='INSERT' then
    job:=new.job_id;
    if new.status='hired' then delta:=1; end if;
  else
    job:=new.job_id;
    delta := (case when new.status='hired' then 1 else 0 end) -
             (case when old.status='hired' then 1 else 0 end);
  end if;
  if delta=1 then
    update public.rh_jobs set hired_count=hired_count+1 where id=job and hired_count<openings;
    if not found then raise exception 'RH_VACANCY_FULL' using errcode='P0001'; end if;
  elsif delta=-1 then
    -- A job may already be disappearing in a parent cascade.
    update public.rh_jobs set hired_count=hired_count-1 where id=job and hired_count>0;
  end if;
  return null;
end $$;
revoke all on function recruithub_private.update_hire_capacity() from public, anon, authenticated;
create trigger rh_hire_capacity after insert or update of status or delete on public.rh_referrals
  for each row execute function recruithub_private.update_hire_capacity();
