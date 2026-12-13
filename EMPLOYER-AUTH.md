# RecruitHub employer sign-in preview

This branch adds an isolated email/password account page. It does not import demo records, grant any employer/admin permissions in the demo, or activate Premium. No changes need to be made to production to try this page.

## Set up the preview

1. Use a dedicated test Supabase project. In Authentication, enable the email/password provider and email confirmation. For tests beyond the project's team members, configure a test SMTP sender.
2. Run `python3 -m http.server 8000` from the repository root (or deploy only to a separate test preview).
3. In Supabase URL Configuration, set the preview base URL as the Site URL. Allow the exact `employer-account.html?lang=xx` redirect on the preview origin for each required language: `en`, `pl`, `ru`, `uk`, and `ro`. Keep production and preview allowlists separate.
4. In `employer-auth-config.json`, set the project URL (the HTTPS `<project>.supabase.co` origin, without a trailing slash) and the project's **publishable** key (`sb_publishable_…`). Do not put a secret, service-role key, SMTP password, or test credentials in this repository.
5. On the home page choose Sign in → Employer account. Register a test address, confirm it by email, sign in on two browsers or devices, and verify that Sign out closes only the current session.

An empty config fails closed: the page shows that employer sign-in is not yet enabled and no account data is submitted. The browser SDK URL is pinned and checked with Subresource Integrity. See the [Supabase Auth API docs](https://supabase.com/docs/reference/javascript/auth-signinwithpassword).

Before production, add password recovery, decide how employers are verified, and enforce access to real marketplace data on the server. Stripe and other payments are intentionally out of scope.

## Integration check with a real local Auth server

For isolated verification, the page also accepts its exact same origin as the
Supabase URL when served over HTTP on `127.0.0.1`. Serve the preview files and
proxy `/auth/v1/` to a local GoTrue instance on that one origin. Keep the
preview, PostgreSQL, and SMTP sink bound to loopback. This does not allow an
insecure or localhost Auth endpoint on the published site.

Verified against Supabase Auth v2.199.0 and local PostgreSQL in Chromium:
registration through the mobile Profile entry, rejection before email
confirmation, actual confirmation mail captured by a local SMTP inbox, opening
the confirmation link in a clean browser context, the same account signing in
from independent mobile-sized and desktop browser profiles, session restoration
on reload, and local sign-out without disturbing the other session. No external
mail, live project, or published site was used.

## Hosted preview acceptance checklist

- Keep the preview isolated from the deployed site and use a dedicated Supabase project with no real candidate records. Only the publishable key belongs in frontend config.
- Verify that the preview URL is reachable over HTTPS before testing on a phone. Set the Supabase Site URL and allow the precise confirmation paths for the preview; do not copy production redirects.
- Enable email confirmation. For the built-in mailer, use a test recipient already on the Supabase organization team. To test delivery to a regular non-team address, configure a dedicated SMTP sender first. See the [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).
- Create one test account. Verify actual delivery, confirm the link on the preview, and sign in from a second browser. Verify that sign-out closes only the current session.
- Do not interpret a successful local SMTP or team-only test as proof that production email works. Keep production unchanged and record which hosted checks passed.

### RecruitHub Test

The preview branch uses the dedicated **RecruitHub Test** hosted project. The
committed key is the frontend publishable key, not a database or service secret.
The hosted Auth settings endpoint verified that email registration and required
email confirmation are enabled. Keep the branch separate from production;
hosted delivery outside the organization must still be verified before rollout.

Cloud test on 2026-12-13: the hosted project accepted a registration and
delivered its confirmation message to one organization-member Gmail inbox.
Opening that project's confirmation link marked the test email as confirmed,
and two independent password sign-in calls returned authenticated sessions.
This verifies the hosted Auth and its built-in sender for the team inbox, not
production delivery to arbitrary addresses or a deployed public callback URL.
