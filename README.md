# RecruitHub

Recruitment marketplace for employers and independent recruiters in Poland.

## Run locally
Open `index.html` in a browser. No installation required.

## MVP demo
- Employer, recruiter and admin role views
- Job listings, referrals and candidate status tracking
- Simulated reward reservations (14/21/30 days), 10% commission and payouts
- Simulated $22.99 monthly Premium subscription
- RU, PL, UK, RO, EN interface

The separate demo uses browser-local fictional data. Production uses Supabase with individual account permissions and a restricted invitation-based rollout. There are no real financial transfers. Production payments require legal and security review.

## Launch preparation (draft)
See [authentication launch gate](docs/launch-auth.md) for phase 1 implementation, backend prerequisites and test instructions. This branch does not enable public registration or payments.

- [Phase 2: account settings and operations](docs/launch-accounts.md) — applied account and identity migrations, profile review, admin separation, payout status and deployment gates.
- [Authentication email templates](docs/launch-email.md) — prepared, not installed. SMTP, SMS and identity/payout providers still need configuration.
