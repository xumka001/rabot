# RecruitHub marketplace MVP (test)

The real test workspace is `market.html`. Sign in first, then choose one role per
account: employer or recruiter. The existing browser-local demo remains
separate. No demo vacancies or candidate records were imported.

| Employer | Recruiter |
| --- | --- |
| Create a draft or publish a vacancy; edit its details; archive it. | Browse and filter published vacancies; save favorites. |
| See candidate referrals only for owned vacancies. | Refer a candidate after confirming consent; see only own referrals. |
| Accept, mark started, confirm hire, or reject in order. | Withdraw a submitted referral and see private status history. |

Rollout uses a dedicated Supabase test project. The browser only gets the
publishable key. Roles are immutable via the browser API, grants are explicit,
and all tables have row-level security. Applicant details, favorites, and
history are not public. The test reward is informational; there are no live
subscriptions or payouts. Use fictional names and emails until consent,
retention/erasure procedures and production privacy settings are approved.

## Verification

- Run `supabase/tests/recruit_market.sql` as a database operator after migration.
  It creates synthetic users transactionally, checks both roles, isolation among
  different users, the vacancy–referral–hire flow, history, consent, duplicate
  prevention, and anonymous restrictions. All fixtures are rolled back.
- For a live browser check, use separately confirmed employer and recruiter
  test accounts. The default Supabase email service only reaches organization
  members; configure the intended callback URL and production mail sender
  before opening registration to outside users.
- Authentication's leaked-password protection is disabled in this test
  Supabase project. Review it before production. Payments, production
  migrations, and the published site are deliberately out of scope.
