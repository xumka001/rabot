# RecruitHub admin preview

This sandbox tracks **fictional DEMO points only**. There is no currency,
payout processor, wallet, payment API, or link to real funds.

- A database operator must explicitly provision the exact confirmed Supabase
  Auth user UUID. Normal signed-in users cannot create admin membership.
- Manually verified employers are recorded with status, reason, operator ID and
  time. Employers submit only a legal name and Polish NIP; format validation is not registry verification. New publications require an approved company and must match its verified name. Existing published vacancies are not archived on resubmission. Never enter passport or bank information here.
- Request or debit/credit first; review and approve or reject in a separate
  deliberate action. A single admin can use both steps **in the sandbox**.
  Production funds would require a separate system with independent second
  approver, verified business/KYC and provider/payment review.
- Balance changes are atomic; each approved request records one immutable
  movement, and rejected or failed approvals do not change balances. Debits
  cannot produce negative balances. Each operation is at most 1,000,000
  DEMO points; account balances are capped at 1,000,000,000 DEMO points.
- Audit and applied movements are append-only under normal SQL operations.
  Only the operator can alter the database schema itself.
- Keep the `recruithub_admin` schema out of the Supabase Data API exposed schema
  list. The only frontend entrypoints are the authenticated public
  `rh_admin_*` wrappers. Do not write personal data or real case details in
  this environment's free-text reason fields.

Sandbox operator bootstrap, after verifying the exact confirmed account UUID
against the intended project (never run from a client or include in a migration):

```sql
insert into recruithub_admin.admins (user_id) values ('<VERIFIED_TEST_AUTH_USER_UUID>'::uuid) on conflict do nothing;
```

The migration intentionally provisions **no real account**. Removing an admin
membership revokes access on the person's next RPC attempt, even before an
existing JWT expires. Run the synthetic rollback test after applying the
migration.

## Private review

- The live test admin screen is `admin.html`, with company review, pending demo
  operations, and a journal. The corresponding employer workspace is
  `market.html`. Neither changes any real account balance.
- The employer lands on “My vacancies”; “All vacancies” lists published ones.
  Only the owner can edit a vacancy, and other employers cannot read its drafts
  or applicant records.
- To connect a company, submit a legal name and Polish NIP. The checksum is a
  format check, not a match against a registry or proof of ownership.
- For a real rollout, choose a verification provider and collect its reference
  and status rather than raw identity scans. Do not copy real IBANs into the
  preview. Payment account setup is a separate, later workflow.
