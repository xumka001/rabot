alter policy rh_jobs_read on public.rh_jobs using (
  employer_id=(select auth.uid()) or (
    status='published' and (select role from public.rh_profiles where id=(select auth.uid())) in ('employer','recruiter')
  )
);
