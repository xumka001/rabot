# Phase 2 — account settings and operations

## Actual production database (2026-12-26)
Applied additive migrations (tracked under database/applied/):
- 20261226180936 — account details, review history, owner-controlled delegated admins, masked payout status.
- 20261226181114 — verified-email profile onboarding with server-side role restrictions.
- 20261226181229 — private identity status, writable only by trusted service infrastructure.

Rollback integration tests against real PostgreSQL verified role isolation, immutable roles,
cross-account read denial, inability to self-verify or assign admin, owner delegation/removal,
review access, confirmed-email requirement, and private identity status. Synthetic data was rolled
back. Security Advisor reported seven pre-existing informational findings for intentionally
denied private admin tables, no new warnings/errors. These tests are not full end-to-end live
user session or browser tests.

## Included in branch
- Five-language account settings: contact name, optional phone and recruiter NIP.
- Company/NIP data stays in the existing employer workspace; owner-only company review uses
  existing server RPCs, a reason and the exact submission ID. Company registration must be
  checked manually, not inferred from a valid checksum.
- Review status is scoped to the saved profile version. Profile review, company verification,
  identity verification and payout verification remain separate.
- Identity status and payout status display only data returned by the real protected database.
  These provider-hosted flows are not active. No raw passport or bank account upload.
- Separate operations page for owner and delegated profile-review administrators. Delegated
  administrators cannot grant others access or access owner-only company decisions.
- NIP and Polish IBAN checksum domain checks, not proof of registry or bank ownership.

## Release gate
The branch remains a draft; no new frontend is published until visual and authenticated
end-to-end testing succeeds. Keep public signup, recovery, account settings and provider
features disabled in client config until corresponding tests and backend setup pass. A confirmed
real owner account must be assigned in the private owner singleton; never use email metadata
or the GitHub handle as application authorization. Verify mobile/desktop, two separate tenants,
company review, stale data races, revoked admin and access protections in actual sessions.
Review retention and privacy policy. Before payments, paid Premium, IBAN and passport onboarding
require an approved provider, legal/security review and tested signed webhooks. See launch-auth.md
and launch-email.md.
