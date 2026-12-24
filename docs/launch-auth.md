# RecruitHub — authentication launch gate

This branch is **not deployed**. Production remains invitation-only. The existing
Supabase database is not being replaced. On 2026-12-24 the Supabase connector
reported a hibernated project and PostgreSQL authentication errors, so no schema
change has been applied and no live authentication test has passed.

## Phase 1 — implemented in this branch

- Separate signup and sign-in actions, role selector (employer/recruiter only).
- Real Supabase signUp API, email confirmation required. Role intent metadata
  is only an onboarding hint; the authoritative role is a server-protected profile.
- Recovery request and token-hash verification, password update with a separate
  non-persistent recovery session. Never store or log reset tokens.
- Public registration and password recovery remain disabled in
  employer-auth-config.json. Client flags alone do not secure a backend.
- Tests use mocked SDK clients; no email is sent.

## Deployment prerequisites — do not skip

1. Restore access to RecruitHub Production, inspect database tables, policies,
   grants, admin and owner RPC definitions. Run database/launch-preflight.sql
   read-only and Supabase Security Advisor. Confirm RLS on all exposed tables.
2. Keep public signup disabled server-side until role and onboarding policies
   prevent any elevation to owner/admin and prevent cross-account access. Confirm
   email verification required and minimum password length 12 on the server.
3. Configure company SMTP, email confirmation, allowed redirect URLs for
   employer-account.html and reset-password.html on the final HTTPS domain.
   Use standard confirmation email links for signup; configure the recovery email
   template with a direct HTTPS link to reset-password.html?token_hash={{ .TokenHash }}
   (use the actual approved site origin and base path). Do not use third-party
   redirectors; verify the template on a test environment first.
4. Implement and enforce signup abuse protection (e.g. CAPTCHA and rate limits),
   publish reviewed privacy/terms, then test on isolated test project with
   employer/recruiter/admin/owner accounts and two distinct tenants.
5. Verify signup from each role, email delivery, expired/reused tokens, recovery,
   sign-out, mobile UI, unauthorized queries, attempts to edit role, access to a
   different tenant's job/referral, anonymous access, and privileged RPC access.
6. Only after passing tests: deploy approved config and enable appropriate
   server settings and the publicRegistrationEnabled/recoveryEnabled flags.
   If a gate fails, keep both features disabled.

## Phase 2 — database/account work after access is restored

Inventory current schema before creating migration files. Preserve existing
profiles and role checks. Add only missing relations, with server checks and RLS:

- employer and recruiter profile fields; verified company NIP, optional tax
  details for recruiters where needed, verification state and audit trail.
- owner and admin permissions managed server-side, immutable by ordinary users.
- employer jobs, recruiter referrals, candidate status events, moderation.
  Log only necessary personal data; scope by employer/recruiter and permissions.
- payment provider account references and masked payout details. Never expose
  full IBAN in public records, localStorage, frontend logs or URLs; prefer
  provider-hosted onboarding. Do not collect banking information before the
  payment provider and data policy are ready.
- Premium entitlement from verified server-side billing events; real payment
  ledger and idempotent webhooks only after a provider approves this business
  model and the funds-flow design is validated. No simulated cash balances.

## Test command

```sh
node --test tests/auth-flow.test.mjs
```

Manual integration tests are pending live DB access. Do not merge this draft as
a commercial launch.
