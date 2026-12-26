# RecruitHub account communications — prepared, not active

The four responsive Polish/Russian templates in `auth-templates/` are ready for review:
- confirm-signup.html — subject: RecruitHub | Potwierdź e-mail / Подтвердите почту
- invite.html — subject: RecruitHub | Zaproszenie / Приглашение
- recovery.html — subject: RecruitHub | Nowe hasło / Новый пароль
- reauthentication.html — subject: RecruitHub | Kod bezpieczeństwa / Код безопасности

**None has been installed or sent.** The current Free project was created after June 3, 2026.
According to Supabase's documentation, customizing email templates with its built-in sender is
unavailable for new Free projects; configure an approved custom SMTP sender or supported email
hook (or an eligible plan) first. See https://supabase.com/docs/guides/auth/auth-email-templates
and https://supabase.com/docs/guides/auth/auth-smtp.

Before sending: confirm sender domain ownership, SPF/DKIM/DMARC, redirect allowlist, required
email confirmation and auth rate limits. Configure approved SMTP credentials in the dashboard
only, never in the repository. The invite/recovery links use the current GitHub Pages base path;
update both if the production domain changes. Test each real email, token expiry and one-time
use, desktop and mobile clients, and password recovery after signing out. Do not reuse tokens or
log them. The signup link uses the actual Supabase ConfirmationURL. No emails are sent by static
HTML, and no credentials are stored in the repository.

Phone verification/SMS is a separate integration. No SMS provider or phone authentication is
configured. Proposed text (only when sent by a real OTP provider):
"RecruitHub: Twój kod to {{ .Code }}. Nie udostępniaj go nikomu." Configure provider's supported
template variable and approved anti-abuse limits before use. Do not claim SMS verification until
delivery and confirmation are tested.

Identity review: use a provider-hosted passport scan process, signed webhooks and server-only
status writes. Never collect passport photos in chat, public storage, or the GitHub repository.
A profile-data review is not an identity verification. Bank account onboarding likewise requires
an approved payout provider and masked status only.
