-- Integration check: synthetic rows only; everything is rolled back.
begin;

insert into auth.users(id,email) values
 ('d76a22b8-08e1-4d33-9737-dc9540160001','qa-history-a@example.test'),
 ('d76a22b8-08e1-4d33-9737-dc9540160002','qa-history-b@example.test'),
 ('d76a22b8-08e1-4d33-9737-dc9540160003','qa-history-empty@example.test'),
 ('d76a22b8-08e1-4d33-9737-dc9540160004','qa-history-employer@example.test'),
 ('d76a22b8-08e1-4d33-9737-dc9540160005','qa-history-no-profile@example.test');
insert into public.rh_profiles(id,role,display_name) values
 ('d76a22b8-08e1-4d33-9737-dc9540160001','recruiter','History QA A'),
 ('d76a22b8-08e1-4d33-9737-dc9540160002','recruiter','History QA B'),
 ('d76a22b8-08e1-4d33-9737-dc9540160003','recruiter','History QA Empty'),
 ('d76a22b8-08e1-4d33-9737-dc9540160004','employer','History QA Employer');

with inserted as (
  insert into recruithub_admin.demo_requests
    (id,account_id,operation,amount,reason,idempotency_key,status,requested_by,reviewed_by,reviewed_at,review_reason)
  select ('958eaacd-2720-44bc-92d4-d1ea210d'||lpad(n::text,4,'0'))::uuid,
    (case when n<=32 then 'd76a22b8-08e1-4d33-9737-dc9540160001' else 'd76a22b8-08e1-4d33-9737-dc9540160002' end)::uuid,
    case when n<=32 then 'credit' else 'debit' end,
    case when n<=32 then n else 7 end,
    'SYNTHETIC IGNORE',('958eaacd-2720-44bc-92d4-d1ea210e'||lpad(n::text,4,'0'))::uuid,
    'approved','d76a22b8-08e1-4d33-9737-dc9540160004','d76a22b8-08e1-4d33-9737-dc9540160004',now(),'SYNTHETIC IGNORE'
  from generate_series(1,33) as n
  returning id,account_id,amount,operation
)
insert into recruithub_admin.demo_entries
  (request_id,account_id,signed_amount,balance_after,applied_by,created_at)
select id,account_id,case operation when 'credit' then amount else -amount end,1000+amount,
  'd76a22b8-08e1-4d33-9737-dc9540160004',
  case when amount>=31 then '2026-03-01 00:00:00+00'::timestamptz
    else '2026-01-01 00:00:00+00'::timestamptz+amount*interval '1 minute' end
from inserted;

set local role authenticated;
do $$
declare history_rows jsonb;
        denied_user text;
begin
  if has_table_privilege('recruithub_admin.demo_entries','SELECT') then
    raise exception 'Direct ledger read accidentally granted';
  end if;
  perform set_config('request.jwt.claim.sub','d76a22b8-08e1-4d33-9737-dc9540160001',true);
  history_rows:=public.rh_recruiter_demo_history();
  if jsonb_array_length(history_rows) is distinct from 30
    or (history_rows->0->>'signed_amount')::int is distinct from 32
    or (history_rows->1->>'signed_amount')::int is distinct from 31
    or (history_rows->29->>'signed_amount')::int is distinct from 3
    or (history_rows->0->>'balance_after')::int is distinct from 1032
    or exists (
      select 1 from jsonb_array_elements(history_rows) with ordinality h(entry, row_n)
      where h.entry-'created_at'-'signed_amount'-'balance_after' <> '{}'::jsonb
        or h.entry->>'created_at' is null
        or h.entry->>'balance_after' is null
        or (h.entry->>'signed_amount')::int is distinct from (33-h.row_n)
    )
  then raise exception 'History was not capped, sorted, or isolated'; end if;

  perform set_config('request.jwt.claim.sub','d76a22b8-08e1-4d33-9737-dc9540160002',true);
  history_rows:=public.rh_recruiter_demo_history();
  if jsonb_array_length(history_rows) is distinct from 1
    or (history_rows->0->>'signed_amount')::int is distinct from -7
  then raise exception 'Other recruiter did not receive only own debit'; end if;

  perform set_config('request.jwt.claim.sub','d76a22b8-08e1-4d33-9737-dc9540160003',true);
  if public.rh_recruiter_demo_history() is distinct from '[]'::jsonb then
    raise exception 'Empty history is not []';
  end if;

  foreach denied_user in array array['d76a22b8-08e1-4d33-9737-dc9540160004','d76a22b8-08e1-4d33-9737-dc9540160005'] loop
    perform set_config('request.jwt.claim.sub',denied_user,true);
    begin
      perform public.rh_recruiter_demo_history();
      raise exception 'Non-recruiter was allowed';
    exception when insufficient_privilege then null;
    end;
  end loop;
end
$$;

set local role anon;
do $$
begin
  if has_function_privilege('public.rh_recruiter_demo_history()','EXECUTE') then
    raise exception 'Anonymous EXECUTE was granted';
  end if;
  begin
    perform public.rh_recruiter_demo_history();
    raise exception 'Anonymous was allowed';
  exception when insufficient_privilege then null;
  end;
end
$$;

rollback;
select 'Recruiter history verified: own only, 30 entries, signed points, protected RPC, rollback' as check_result;
