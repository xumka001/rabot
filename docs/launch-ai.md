# RecruitHub AI — draft server integration

The current FAQ stays unchanged and labeled as help, not generative AI.
The new authenticated chat calls a real Supabase Edge Function backed by the
OpenAI Responses API. No placeholder AI answers. The feature flag is false.

Before release: restore Supabase database access and apply the reviewed draft
quota SQL in an isolated test project. Deploy the Edge Function with JWT
verification enabled and configure server-only OPENAI_API_KEY, OPENAI_MODEL,
RECRUITHUB_ALLOWED_ORIGINS, and RECRUITHUB_AI_ENABLED. Select an available
model and set provider/project spending limits. Never commit secrets; API
charges are separate from ChatGPT subscriptions. Keep the public flag off until
an authorized user and an unauthorized session have both been tested.

The function validates the user JWT, allows only verified non-anonymous users,
enforces a database-backed limit of 10 requests per UTC day, caps request size,
rejects common personal-data patterns, and sends text only after user
acknowledgment. This pattern check is incomplete; do not allow real candidate
CVs or personal data in the AI form. The assistant has no access to candidate
records, payments or account privileges. Review privacy notice, provider data
processing and retention, prompts, error handling, abuse limits and accessibility.
The frontend stores no chat history in localStorage. The provider may retain
data under its applicable data controls; store:false is not a guarantee of
zero retention. Do not enable without a human-approved notice and consent flow.

This code has not been deployed or tested against OpenAI or Supabase.
