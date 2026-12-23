# Never Lost Japan live V1 report

12 December 2026 · branch `migration/v1-hono-vite` · working tree preserved, not merged to `main`

## 1. Status / තත්ත්වය

The dedicated Supabase project is connected, the four existing migrations are applied, and the real catalogue metadata is imported and still unpublished. The Worker `neverlost-japan` is deployed on the confirmed Cloudflare account. Google sign-in, session restoration, and administrator bootstrap are waiting on Google OAuth credentials.

නිවැරදි Supabase ව්‍යාපෘතිය සම්බන්ධ කර, පවතින migrations හතර යොදා, සැබෑ නාමාවලි දත්ත ප්‍රකාශයට පත් නොකර ආයාත කර ඇත. `neverlost-japan` Worker එක තහවුරු කළ Cloudflare ගිණුමේ යොදවා ඇත. Google පිවිසුම සහ පරිපාලක ගිණුම සැකසීමට Google OAuth අක්තපත්‍ර අවශ්‍යයි.

## 2. Permanent URLs / ස්ථිර ලිපින

| Item | Value |
| --- | --- |
| Permanent website | https://neverlost-japan.rttthushan2.workers.dev/ |
| API health | https://neverlost-japan.rttthushan2.workers.dev/api/v1/health |
| Cloudflare account | Rttthushan2@gmail.com's Account (`ab1b767ed8ca3e4a99cfee764a2dc833`), signed in as `rttthushan2@gmail.com` |
| Worker name | `neverlost-japan` |
| Current version | `783fa56b-07dd-487d-a901-7bb91ac1a85c` |
| First upload version | `eb6980d4-dc23-467a-b6a5-e2dc0573b4b2` |

Health response: `ok=true`, `environment=production`, `authMode=supabase`, `resources=2664`, `published=0`.

## 3. Supabase / දත්තගබඩාව

| Item | Value |
| --- | --- |
| Project | `neverlost-japan` |
| Reference | `fixllwlkekxmdowhxhad` |
| Organization | `tt25304025-dev's Org` |
| Region | `ap-northeast-1` |
| Status | `ACTIVE_HEALTHY` |
| Database | `postgres`, PostgreSQL 17.12, user `postgres` at the time of identity check |
| Plan indicator | Dashboard shows the Free plan |
| Connection | Hosted project reached through the authorized Supabase connection. Local `SUPABASE_DB_URL` is not stored because the database password was not required for the hosted migration path. |

`thushan-portfolio` remains `ACTIVE_HEALTHY`. `thushan-portfolio-staging` remains `INACTIVE`. Neither project was modified.

Applied migrations, recorded as:

- `001_init`
- `002_backend_foundation`
- `003_frontend_queries`
- `004_download_permission`

Verified after apply:

- Application tables exist with row level security enabled.
- Publication and rights check constraints are present.
- Catalogue, search, audit, and activity indexes are present.
- `nl_*` RPCs are executable by `service_role` and denied to `anon` and `authenticated`.
- `anon` and `authenticated` cannot use `resource_catalogue_private` or select catalogue rows.
- `authenticated` can select its own profile email column. Guest profile select is denied.
- Private catalogue tables have RLS enabled and no browser policies, which keeps them closed to client roles.

Local secrets are in ignored files `apps/api/.env` and `apps/web-vite/.env.production.local`. Worker secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are stored on the Worker. The service-role key is not in the frontend bundle.

## 4. Catalogue counts / නාමාවලි ගණන්

| Check | Result |
| --- | --- |
| Videos | 1937 |
| PDFs | 727 |
| Total | 2664 |
| Source rows | 2664 |
| Search rows | 2664 |
| Pending reviews | 7 |
| Published | 0 |
| Publication eligible | 0 |
| Download permitted | 0 |
| Distinct UUIDs and codes | Match the source set |
| UUID/code pair hash | `0f7a993be7ebc2652c076827fda61b99`, matching the local catalogue |
| Teaching order | Present on all 1937 videos; absent on all 727 PDFs, matching the source |
| Review status | `renamed_verified` 1935, `organized` 722, `pending_review` 7 |
| Title confidence | Matches the source distribution |
| Rights | `unverified` 1937, `unverified_local_only` 727 |
| PDF open status | `PAGE_COUNT_READ` 724, `REPAIRED_ON_OPEN` 2, `OPEN_ERROR: FileDataError` 1 |
| Second import | Counts and checksums unchanged (`identity_checksum` `24456e8be780b36ee2a1faa0e08749eb`, `metadata_checksum` `30e83427db8965746c135696b4b0476d`) |
| Auth users | 0 |
| Profiles | 0 |
| Media files uploaded | None |
| Google Drive files or permissions changed | None |

The hosted import used the existing importer's row mapping and the same idempotent insert statements, because the local importer needs `SUPABASE_DB_URL`. Every real resource remains unpublished.

## 5. Authentication and administrator / පිවිසුම සහ පරිපාලක

| Item | Status |
| --- | --- |
| Site URL | `https://neverlost-japan.rttthushan2.workers.dev` |
| Redirect URL | `https://neverlost-japan.rttthushan2.workers.dev/login` |
| Google provider | Disabled |
| Live Google sign-in | Not completed |
| OAuth callback, session restoration, token refresh, sign out, pending state | Waiting on an enabled Google provider and an owner sign-in |
| Administrator | Not granted. No verified user UUID exists yet. |

Google Cloud is signed in as `rttthushan6@gmail.com`. The console asked for Google Cloud Terms of Service acceptance, and no projects were listed. Terms were left for the owner to accept.

Required Google settings after the owner accepts the terms:

1. Create or select a Google Cloud project on the free tier. Do not enable billing.
2. Configure the OAuth consent screen and add the owner Google account as a test user if the app is in testing.
3. Create a Web OAuth client.
4. Authorized JavaScript origin: `https://neverlost-japan.rttthushan2.workers.dev`
5. Authorized redirect URI: `https://fixllwlkekxmdowhxhad.supabase.co/auth/v1/callback`
6. In Supabase, open Authentication → Sign In / Providers → Google, enter the client ID and client secret there, and enable Google. Do not paste those values into chat.
7. Sign in at `https://neverlost-japan.rttthushan2.workers.dev/login`.
8. After that sign-in, the verified UUID from Authentication → Users can be used with `scripts/bootstrap-admin.sql`. Administrator access must use that verified UUID.

`Continue with Google` starts PKCE against Supabase and currently returns `Unsupported provider: provider is not enabled`.

## 6. Hosted checks / සජීවී පරීක්ෂා

| Check | Result |
| --- | --- |
| Production smoke script | 9/9 passed |
| Home, nested lesson URL, login | HTTP 200 |
| Search and PDF list | HTTP 200, empty because nothing is published |
| Guest `/api/v1/me`, admin statistics, mock download | HTTP 401 |
| Synthetic `X-Test-User` on `/api/v1/me` | HTTP 401 |
| Unpublished video metadata | HTTP 404 |
| Unpublished watch and download | HTTP 401 |
| Synthetic media route in production | HTTP 404 |
| Production resource list | Empty |
| Level counts | N1, N2, and N3 report zero published courses |
| Course list for N1 and N3 | HTTP 404 while no published courses exist |
| Frontend bundle | Contains the project URL; no service-role marker and no synthetic admin marker |
| Home page | Loaded with the existing NeverLost Japan layout |
| Search UI | “No matching resources” for unpublished catalogue search |
| PDF library | Empty unpublished state |
| Mobile layout | Bottom navigation and stacked home layout rendered |
| Backend tests | 31 passed |
| Browser regression | 19 passed, 1 skipped visual-capture case |
| Release bundle scan | Passed |

Admin dashboard, approval, ban, eligibility, and audit actions on the hosted site were not exercised because no administrator session exists yet. Those flows passed in the local browser suite.

## 7. Remaining blockers / ඉතිරි බාධා

- Google provider credentials are not installed.
- Owner Google sign-in has not happened.
- Administrator bootstrap is waiting on that verified sign-in.
- Hosted admin management checks wait on the administrator session.
- Real media stays unpublished until rights are verified. No media files were uploaded.
- `SUPABASE_DB_URL` is not stored locally. Future direct `psql` work needs the database password placed in a local ignored file or private libpq settings, not in chat.

## 8. Costs / වියදම්

No domain was purchased, no billing was enabled, and no paid Cloudflare product was added. Supabase `neverlost-japan` is on the Free plan. The Worker is on the account's workers.dev hostname. Account-wide Cloudflare subscription listing was not available to the connected billing scope, so historical account charges were not read. This release did not create a paid subscription.

## 9. Rollback / ආපසු හැරවීම

Keep the migration branch unmerged until the owner approves.

Worker rollback to the first upload, which does not include the later secret versions:

```powershell
npm exec -w apps/api -- wrangler rollback "eb6980d4-dc23-467a-b6a5-e2dc0573b4b2" --env=""
```

Current working version:

```powershell
npm exec -w apps/api -- wrangler rollback "783fa56b-07dd-487d-a901-7bb91ac1a85c" --env=""
```

Then repeat:

```powershell
./scripts/v1.ps1 -Action Smoke -BaseUrl "https://neverlost-japan.rttthushan2.workers.dev/"
```

Leave migrations 001–004 in place unless a reviewed database recovery is required. Do not delete `thushan-portfolio` or `thushan-portfolio-staging`.
