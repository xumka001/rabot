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
