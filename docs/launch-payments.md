# Phase 4 — financial launch foundation (draft)

No real transfers, bank details, subscriptions, escrow or balances are enabled.
A real payment provider must approve the business and funds flow before accepting
money; a standard card authorization is not an escrow account. Candidate service
periods of 14/21/30 days must not be equated automatically with card-hold duration.
The existing site's publication and checkout gates remain closed.

## Prepared
- Integer-grosz calculation for PLN rewards: 10% fee, nearest grosz half-up,
  remainder to recruiter. This is a proposed rounding rule, not approved tax
  treatment. No demo cash is presented as a real balance.
- Strict lifecycle transition helper (funding, qualifying, eligible,
  transfer/refund/dispute); this is logic to integrate with provider events,
  not proof that any money moved.
- Draft read-only premium entitlement and service-only provider event deduplication
  tables. A verified paid subscription must create the entitlement on the server.

## Provider choice and work not yet completed
Candidate: Stripe Billing + Connect, subject to eligibility and provider approval.
Confirm company information, Polish legal/regulatory/tax obligations, currency and
final subscription price, cancellation/refund policy, recruiter classification,
whether client money can be held, and the precise start/stop conditions for the
14/21/30-day term. Do not accept payment on behalf of third parties before this.
Use hosted onboarding to collect IBAN and identity information; store only provider
references in a restricted backend and masked status in user-facing tables. Do not
store raw bank data in a public table, URL, frontend logs or browser storage.

When database access is restored, inspect current company/jobs/referrals schema
and existing authorization functions before adding payment/reward relations.
Implement signed, replay-safe webhook verification, server-side payment creation
and idempotency, ledger with immutable entries and reconciliation, payout failure
and dispute handling, and a server-enforced Premium entitlement check on job
publication. Never trust a checkout success URL, frontend balance or user-written
metadata to authorize money movement or publish jobs. Use provider test mode first.
The current mock balance must stay clearly disabled for real finance.

Verify provider-approved funds flow, withdrawal limits and tax/VAT treatment with
the owner and qualified advisers. Test success, failed payment, duplicate and
out-of-order webhooks, cancellation, refunds and chargebacks, disputed hire,
revoked Premium, insufficient funds, payout failures, tenant isolation, and
reconciliation. Only enable live mode after explicit approval and verification.

Provider documentation:
- https://docs.stripe.com/connect
- https://docs.stripe.com/connect/hosted-onboarding
- https://docs.stripe.com/billing/subscriptions/webhooks
- https://docs.stripe.com/webhooks/signature
