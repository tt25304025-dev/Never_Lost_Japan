# Production operations

| Symptom | Runbook |
| --- | --- |
| Website unavailable | Verify the confirmed HTTPS origin and a nested page. Check the Worker deployment and Static Assets. Run `./scripts/v1.ps1 -Action Smoke -BaseUrl <origin>`. |
| API unavailable | Check `/api/v1/health` and correlate its `X-Request-Id` with Workers Logs. Inspect status and error code, then environment bindings and Supabase service health. |
| Supabase unavailable | Verify project status, project reference, database connections and spend or quota limits in Supabase. A healthy API in production should report `environment=production` and `authMode=supabase`. |
| Google sign-in fails | Check Google OAuth consent/test users and the Google redirect to Supabase. Check Supabase Authentication → URL Configuration for the exact HTTPS `/login` redirect. Retest in a new session with an authorized account. |
| Approval fails | In Admin → Users, verify the signed-in profile, its current status and the audit event. An approved account can be revoked separately from removal from Google eligibility. |
| Media access fails | Compare the API status, audit and current account and resource status. Verify publication, rights evidence, provider policy, and explicit download permission. Confirm that a future real capability has not expired and CORS and ranges are correct. |
| Unexpected 429 | Read `Retry-After` and identify the rate limit namespace in Workers configuration. Check repeated requests and shared IP bursts. The current Worker binding is 120 requests/minute per key per location. |
| Rollback | Confirm the intended account, save the current version ID and run `npm exec -w apps/api -- wrangler rollback "<known-good-version>" --env=` from a supported shell, or use the Worker Deployments page. Then run the smoke checks. Keep additive database migrations in place unless a reviewed database recovery requires a change. |

Request IDs and structured error codes are available in the API and Workers Logs. The Worker disables invocation logs. Use the existing admin audit for mutations and media grants. Treat a video-open grant as an authorization event. Keep credentials, provider URLs, user identifiers and private catalogues out of diagnostic captures.
