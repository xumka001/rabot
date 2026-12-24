# Phase 2 — account settings and operations (draft)

## Included
- Account settings UI in all five existing site languages. Employing companies keep
  their existing company/NIP form in the employer workspace; recruiter NIP is
  optional, contact details are private by default.
- NIP and Polish IBAN checksum checks. A checksum is NOT verification of ownership,
  a bank account's existence, or a company's registration.
- User-submitted review of the saved profile version. Changing the profile means
  the new version is unreviewed. This is profile review, not company/KYC clearance;
  the reviewer must verify the supporting information manually.
- Separate operations page for the server-recognized owner and delegated admins.
  Delegated admins may review profiles only, not grant roles, change payments,
  or access existing jobs/referrals. Owner can add/revoke an admin by existing UUID.
- Additive draft SQL for owner-controlled admin roles, account details, review
  history, and read-only masked payout status. No public raw IBAN or payment token.
- Payout status can be written only by trusted server infrastructure when a real
  provider is integrated; no balances or fake payment actions.
- 11 domain unit checks (checksum, role restrictions, versioned review) passed
  in an isolated JS runtime. Browser and SQL integration tests are pending.

## Deployment gate (NOT done)
The existing Supabase project reports ACTIVE_HEALTHY in the project listing but
connections to its database reject credentials (28P01). The SQL below has NOT
been applied. The branch does not enable launchAccountDetailsEnabled, public
signup, password reset, publication, or payment collection.

1. Restore actual database access. Inspect existing schema, RLS and function
   definitions with database/launch-preflight.sql. In particular prove that
   rh_owner_access() is server-controlled and only the real owner can pass it.
   Confirm rh_profiles.id is the Supabase auth user ID and the role cannot be
   modified by user metadata.
2. Review database/draft-account-settings.sql on a separate development database.
   It intentionally creates new tables (no DROP or replacement of existing
   application tables). Resolve naming collisions and inspect Data API grants.
   Do not apply a draft if the underlying role checks are not trustworthy.
3. Before opening the feature, run Security Advisor and role-isolation tests with
   ordinary employers and recruiters from separate accounts, owner and
   non-owner admin, anonymous session and revoked admin. Verify each:
   - only own account detail insert/update; no employer recruiter-NIP spoofing;
   - cross-account reads denied unless an admin reviews the exact pending version;
   - ordinary users cannot set reviewed status, assign admins or change payout
     status; reviewer cannot verify own or an outdated profile;
   - verified status applies only to exact stored version; revoke access takes
     effect without reloading token; no financial data is returned to another user;
   - review history/access matches the privacy/retention policy.
4. Verify account and operations screens visually at 320, 390, 768 and desktop.
   Test read/write, errors, empty states, permissions and concurrent profile edits.
5. Apply reviewed migration through Supabase tooling, verify it, and only then
   enable launchAccountDetailsEnabled. Keep payment features off until provider
   onboarding, company/regulatory review, webhooks, ledger and payout flow are
   approved and tested. Use provider-hosted IBAN collection, never browser
   storage or direct public database input. For registration and recovery see
   docs/launch-auth.md. Do not merge as a commercial launch before verification.
