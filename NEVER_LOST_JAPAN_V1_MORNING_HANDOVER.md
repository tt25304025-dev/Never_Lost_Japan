# Never Lost Japan V1 morning handover

10 December 2026 · `migration/v1-hono-vite` · starting commit `2c3d0e8c64f21a93b9f8b6d8bdb021d457762f8b`

## 1. Executive summary / විධායක සාරාංශය

**Local release validation advanced. Public launch is blocked.** V1 now supports explicitly permitted video downloads as well as PDF downloads. Native synthetic playback supports short-lived authorization and MP4 byte ranges. All 2,664 recovered identities and their source metadata passed a full disposable database import and rerun. The original English interface, Japanese titles, dark red and gold design, recovered media and reference projects were preserved.

The active release is local. Wrangler reported an unauthenticated session, no dedicated Supabase configuration was present, and Google OAuth has not been exercised with a real account. No permanent production URL or version is established. Real video and PDF delivery remains disabled until rights and provider access are authorized.

**දේශීය නිකුතු පරීක්ෂා ඉදිරියට ගෙන ගිය අතර පොදු නිකුතුවට තවම බාධා ඇත.** අවසර ඇති වීඩියෝ සහ PDF බාගත කිරීම ක්‍රියාත්මකයි. කෙටි කාලීන අවසරයකින් පරීක්ෂණ වීඩියෝ ධාවනය හා අවශ්‍ය කොටස් ලබා ගැනීම පරීක්ෂා කළෙමු. සම්පත් 2,664ම දේශීය දත්තගබඩාවකට දෙවරක් ඇතුළත් කර මුල් දත්ත හා සසඳන ලදී. මුල් UI, ජපන් මාතෘකා, මාධ්‍ය හා පැරණි යොමු ගොනු සුරැකිණි. සජීවී Supabase, Google පිවිසුම සහ Cloudflare යෙදවීම තහවුරු කිරීමට අයිතිකරුගේ සැකසුම් අවශ්‍යයි.

## 2. Mission status / කාර්ය තත්ත්වය

| ID | Status | Verification and remaining action / ප්‍රතිඵලය සහ ඉතිරි කාර්යය |
| --- | --- | --- |
| 01 | Completed | Initial branch, SHA, status and existing work recorded. Working files and recovery inputs preserved. |
| 02 | Completed locally | Hono production configuration requires persistent Supabase. New download policy checked in grant and byte routes and in SQL. |
| 03 | Completed locally | Browser navigation, nested routes, retained search, loading, account states, mobile layout and download UI covered by local tests. |
| 04 | Blocked hosted | Four migrations applied in disposable PostgreSQL. A dedicated Supabase project and hosted PostgREST checks are required. The earlier 2/2 account limit remains unconfirmed. |
| 05 | Completed locally | Full import twice, UUIDs and codes, teaching order, all source metadata, rights and review flags, manual-review retention and unpublished state passed. |
| 06 | Partial | PKCE, session code, mocked JWT and verified Google identity paths reviewed. Live login, refresh and sign-out need an authorized account. |
| 07 | Completed locally | Controlled UUID bootstrap denied an unverified identity and was idempotent with one audit event. Real project verification remains. |
| 08 | Completed locally | Approval, eligibility, revocation and bans exercised. Eligibility uses Google accounts. No identity-document collection. |
| 09 | Completed locally | Admin users, status changes, eligibility, statistics, resources, repair flags and auditing verified in the existing browser/API and database suites. |
| 10 | Partial | Existing provider contract retained. Drive preview and API options documented. Authorized real Drive test file and principal unavailable. |
| 11 | Completed locally | Synthetic video playback, seek, byte ranges, expired grant, current ban, allowed and disabled downloads verified. Real provider handling awaits authorized delivery. |
| 12 | Completed decision | Official pricing, limits, revocation and storage tradeoffs recorded. No subscription or bucket created. |
| 13 | Partial | Two-page and single-page Japanese fixtures, slow loading, damaged or expired authorization, fullscreen, download and bounded canvas rendering of a 96-page synthetic PDF exercised. Real PDF range delivery and native device behavior remain open. |
| 14 | Completed locally | Real catalogue rows all unpublished. Existing publication controls plus explicit download permission and owner review workflow documented. Rights evidence remains external. |
| 15 | Completed locally | English and Japanese searches, normalization, aliases, filters, pagination and unpublished exclusion covered. Full catalogue PostgreSQL query timings captured. |
| 16 | Completed locally | Authorization regression tests added for download and native ranges. Existing JWT, RLS, limits, private fields and bundle checks passed. Hosted header and request policy checks remain. |
| 17 | Partial | Active workspaces and advisory path confirmed. Four moderate development findings remain. No compatible upstream Workbox fix found in its current declared glob major range. |
| 18 | Completed measurement | Measured current frontend and database behavior. The probes varied across runs, so further performance tuning needs repeatable measurements. |
| 19 | Completed locally | Repeatable 1/5/10/25-client loopback load test. All 1,968 requests succeeded. Real media and hosted load require a separate authorized run. |
| 20 | Partial | Six responsive widths, browser engines and offline app shell exercised. Native installation, real-device Safari and update across two actual releases remain open. |
| 21 | Completed locally | Disposable recovery restored catalogue, admin profile and audit event. Restricted logical backup/restore instructions prepared. Native tools and authorized hosted restore remain untested. |
| 22 | Completed locally | Health, request IDs, safe structured errors and troubleshooting runbook. Hosted log audience and error diagnosis await deployment. |
| 23 | Completed configuration | Local release gates passed. CI hardened and a manually dispatched deployment workflow prepared. Hosted Actions were not triggered. |
| 24 | Blocked hosted | Production and local Worker dry-runs passed. Wrangler reported no authenticated session. Permanent URL and Worker version require a confirmed target. |
| 25 | Blocked hosted | Local API, database and browser equivalents ran. Public HTTPS, hosted database, real Google OAuth and real admin access require deployment verification. |
| 26 | Completed locally | Current test and build results below. Uncovered real-provider and native device scenarios remain separate launch work. |
| 27 | Completed | Active architecture documentation updated. Recovery inputs, legacy implementations and prior evidence kept. |
| 28 | Completed locally | Windows start, verify, catalogue, build, environment, database and smoke commands plus backup and manual deployment workflow prepared. |
| 29 | Completed | Official provider limits and traffic, storage, request and bandwidth scenarios recorded. Account spending is unknown. |
| 30 | Completed | This bilingual handover and the resumable progress page capture evidence, blockers and next actions. |

`Completed locally` යන්න දේශීය පරීක්ෂා සාර්ථක බව දක්වයි. `Partial` යන්න වගුවේ ඉතිරි පරීක්ෂණ හෝ ක්‍රියාමාර්ග ඇතැයි දක්වයි. `Blocked hosted` යන්න සජීවී ගිණුම් හෝ අවසර අවශ්‍ය බව දක්වයි.

## 3. Test results / පරීක්ෂණ

| Check | Result |
| --- | --- |
| Installation | `npm ci` passed. |
| Backend | 31 passed across API, authorization and PGlite tests. No failures or skips. |
| Full database import and restore | Four migrations, 2,664 identities, two imports, manual-review retention, audited admin bootstrap and disposable snapshot restore passed. |
| Browser | 20 Chromium tests and 12 targeted Firefox and Playwright WebKit checks passed. No failures or skips in the final selected runs. |
| Responsive and visual | Current screenshot and performance run covers six widths and 13 visual states. Evidence is under `%TEMP%/nlj-v1-release-final-20261210`. |
| Build and Worker | API and frontend typechecks, default and dummy public OAuth builds, browser bundle scans, production and local Wrangler dry-runs passed. |
| Production dependency audit | Zero findings. Four moderate full-audit findings in development tooling. |
| Load | 1,968 successes, zero HTTP 429 and zero unexpected failures over local loopback HTTP. |

The load harness uses synthetic profiles, browsing, pagination, search, health, approved watch grants, and low-frequency admin queries. It excludes all external services and media transfer. The following run measured the current implementation while other verification was active on the same machine.

| Concurrent users | Requests | Average ms | p50 ms | p95 ms | p99 ms | Requests/sec |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 48 | 12.34 | 2.23 | 59.40 | 179.61 | 81 |
| 5 | 240 | 9.21 | 7.88 | 19.92 | 24.33 | 540 |
| 10 | 480 | 19.05 | 11.58 | 67.05 | 104.52 | 523 |
| 25 | 1,200 | 37.42 | 26.43 | 111.09 | 153.83 | 666 |

දේශීය API/DB පරීක්ෂණ 31ක් සහ බ්‍රව්සර් පරීක්ෂණ 32ක් සාර්ථකයි. කෘත්‍රිම ගිණුම් සමඟ ඉල්ලීම් 1,968ක් සාර්ථක විය. එම ධාරිතාව Cloudflare, Supabase හෝ Google Drive මත මැනීමට සජීවී අවසර ලත් පරීක්ෂණයක් අවශ්‍යයි.

## 4. Performance / කාර්යසාධනය

| Local Chromium home navigation | Prior recorded measurement | Final probe |
| --- | ---: | ---: |
| First Contentful Paint | 632 ms | 892 ms |
| Largest Contentful Paint | 896 ms | 1,472 ms |
| Encoded same-origin JavaScript | 136,684 B | 136,696 B |

The local production build's main CSS is about 8.50 kB gzipped. The hero is 493,584 bytes desktop and 197,892 bytes mobile. The PDF.js worker is about 1.27 MB uncompressed, excluded from PWA precache and loaded on reader use. These probes are individual local observations. An earlier probe during this session observed 376 ms FCP and 956 ms LCP at the same encoded JavaScript size. The final run measured higher timings while verification was active. Cold searches over 2,664 PostgreSQL records returned 3 normalized English alias matches for Shinkanzen Master and 2 Japanese title matches. Five sampled lookups completed in about 12–43 ms in the latest disposable query check. Hosted reader throughput, OAuth latency, and Worker CPU are pending.

## 5. Security / ආරක්ෂාව

- Download requires current approval, publication, distribution rights, per-resource opt-in and an available provider. Guests, pending and banned profiles and unpublished resources remain denied.
- Native synthetic watch uses an opaque two-minute capability scoped to one resource and only to watch. The capability is held in local runtime memory and is unavailable in production. Each new request checks account status and current publication. It cannot authorize a download. Already delivered bytes remain on the client. Local sign-out removes the reader view; an already issued grant can last up to two minutes unless the account or resource loses access.
- PostgreSQL keeps the new permission off by default and rechecks it when recording a successful download grant. Existing RLS and service-role-only RPCs remain verified locally.
- The standard and OAuth-configured builds passed the private-marker scan. A bare Supabase SDK key prefix is a format check in the SDK. The scan checks complete key shapes and decodes candidate JWTs for a service-role claim.
- Production audit found zero vulnerabilities. The development path `vite-plugin-pwa → workbox-build → glob → minimatch` has four moderate findings. Installed Workbox declares glob 11, and the latest available Workbox still uses that major. The patched glob major exceeds its declared range. The lockfile was left unchanged pending an upstream compatible release.

ආගන්තුක, අනුමැතිය බලා සිටින සහ තහනම් ගිණුම්වලට ආරක්ෂිත මාධ්‍ය ලබාගත නොහැක. බාගත කිරීමට සම්පත සඳහා වෙනම අවසරයක් අවශ්‍යයි. Production dependency audit එකේ ගැටලු 0යි. Development මෙවලම්වල මධ්‍යම මට්ටමේ සොයාගැනීම් 4ක් ඉතිරියි.

## 6. Database / දත්තගබඩාව

Disposable PostgreSQL applied migrations 001–004. It held 1,937 videos, 727 PDFs, seven pending reviews, and zero published catalogue rows. Source lesson identifiers, teaching order, repair/open-error data, title confidence and rights state matched. Reimport preserved an existing reviewed value. RLS and server-only grants passed locally. Hosted persistence and PostgREST remain pending. [Recovery steps](docs/production-readiness/DATABASE_RECOVERY.md)

## 7. Authentication / පිවිසුම

Supabase Google OAuth with PKCE and token refresh is configured in code. Hono validates verified Google identity and current database profile status. Controlled first-admin bootstrap checks the Google identity against the profile UUID and records the database actor. Live OAuth, refresh, bootstrap and administrative sign-in require real owner-authorized configuration and test accounts.

## 8. Media / මාධ්‍ය

Authorized synthetic viewing, seeking, reads and downloads are available locally. The existing Google Drive and PDF filesystem adapters deny real media. The PDF storage recommendation is a private, rights-cleared subset on R2 Standard after explicit authorization of its subscription. A provider-capability or per-request policy must be selected and exercised with an authorized test file before publication. [Storage and rights decision](docs/production-readiness/PDF_STORAGE_DECISION.md)

## 9. Deployment / යෙදවීම

The local Wrangler runtime returned 200 for health, search and a direct nested lesson URL, 401 for guest admin and downloads, and 206 for the approved video range. The configured Worker name is `neverlost-japan`. No confirmed account, permanent frontend/API origin, published version or hosted GitHub Actions result exists for this session. A historic temporary preview was recorded in prior evidence. `.github/workflows/deploy.yml` is manual, runs release gates, requires the `production` environment and validates the configured origin after deploying. The browser build and API are intended to share that HTTPS origin.

ස්ථිර Worker යෙදවීමක් හෝ සජීවී URL එකක් මෙම සැසියේ තහවුරු වී නැත. යෙදවීමට පෙර Supabase, OAuth සහ Cloudflare ව්‍යාපෘති හඳුනාගෙන පරීක්ෂා කළ යුතුයි.

## 10. Owner actions / අයිතිකරුගේ ක්‍රියාමාර්ග

1. **Connect a dedicated Supabase project.** Confirm the Never Lost Japan project in the [Supabase dashboard](https://supabase.com/dashboard). Use **Connect** to set private libpq connection settings. Run `./scripts/v1.ps1 -Action Database`. Back up an existing application database and apply only confirmed missing migrations. For a clean dedicated database, the command below applies all four in order. Set `SUPABASE_DB_URL` privately for that same project before invoking the importer. Repeat database verification. Expect 1,937 videos, 727 PDFs, zero published, zero download-permitted, RLS true and both browser roles denied the checked RPC.
2. **Configure Google sign-in.** In Google Auth Platform, configure the authorized OAuth test users and Google redirect to `https://<project-ref>.supabase.co/auth/v1/callback`. In **Supabase → Authentication → Sign In / Providers → Google**, install the client credentials. In **Authentication → URL Configuration**, set the final HTTPS origin and its exact `/login` callback. On the deployed app, sign in as an authorized test account. Check callback, refresh, logout and pending-account state. After an authorized owner signs in, read their verified UUID from **Authentication → Users** and execute the bootstrap command below. Confirm Admin access and the `admin.bootstrap` audit event. [Google OAuth setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
3. **Deploy to the confirmed Cloudflare account.** In [Cloudflare Dashboard](https://dash.cloudflare.com/) open **Workers & Pages → neverlost-japan → Settings → Variables and Secrets**. Configure the three Supabase bindings from the verified project. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` privately in the local release shell or as GitHub production environment variables for the build. For GitHub also set the confirmed `WORKER_ORIGIN`, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` using environment variables and secrets as defined in the workflow. Run the smoke command below, verify the actual frontend/API URL, and record the version ID. Check a second approved account, its ban and revocation, search, and denial of unpublished media on the hosted app.
4. **Clear rights and select an authorized provider.** Use Admin → Resources to inspect review and repair status. Record evidence for metadata publication, playback or reading, and download separately. Use a permitted provider test object and verify range behavior, signed-grant expiry, revoked access and the download policy before approving real delivery. Keep unreviewed media unpublished.

අවසර ලත් Supabase ව්‍යාපෘතිය තෝරා migrations සහ catalogue import පරීක්ෂා කරන්න. Google OAuth callback සකසා හිමිකරුගේ තහවුරු කළ UUID එකට පමණක් admin තත්ත්වය දෙන්න. නිවැරදි Cloudflare ගිණුමට යොදවා smoke checks කරන්න. බෙදාහැරීමේ අයිතිය තහවුරු කළ සම්පත් සඳහා පමණක් සැබෑ මාධ්‍ය ප්‍රවේශය සලකා බලන්න.

## 11. Costs / වියදම්

No service purchases or billing changes were made. Present account spending is unknown. The application request model is 2,250–9,000 calls per day at 150 DAU, below the 100,000/day Workers Free request limit on its own. Estimated video transfer ranges from 304 to 3,645 GB/month. The video snapshot is 195.89 GiB and PDFs occupy approximately 10.10 GiB unique. The full PDFs exceed both Supabase Free's 1 GB file storage and R2 Standard's 10 GB-month included usage. A rights-cleared subset can fit the included storage. Full-library delivery requires additional allowance or approved paid usage. [Official-source cost model and assumptions](docs/production-readiness/PDF_STORAGE_DECISION.md)

## 12. Rollback / ආපසු හැරවීම

Keep any user changes on the migration branch. Prefer reverting specific release changes once reviewed in Git. For a Worker rollback, select the recorded previous version in Cloudflare or use the rollback command in the runbook and repeat the smoke test. Migration 004 is additive. For database recovery, restore to a disposable project first with matching Auth UUIDs, roles and extensions, then verify application state before switching traffic. [Operations](docs/production-readiness/OPERATIONS.md) · [Database recovery](docs/production-readiness/DATABASE_RECOVERY.md)

## 13. Commands / ප්‍රධාන විධාන

```powershell
./scripts/v1.ps1 -Action Start
./scripts/v1.ps1 -Action Verify
./scripts/v1.ps1 -Action Catalogue
./scripts/v1.ps1 -Action Build
node apps/api/scripts/verify-catalogue.mjs
npm exec -w apps/api -- tsx scripts/load-local.ts

# Dedicated database only. Use checked, private connection settings.
./scripts/v1.ps1 -Action Database
$pending = Get-ChildItem apps/api/migrations/*.sql | Sort-Object Name
# For an existing schema, replace this list with confirmed missing migrations.
foreach ($migration in $pending) {
    psql -X -w -v ON_ERROR_STOP=1 -f $migration.FullName
    if ($LASTEXITCODE -ne 0) { throw 'Database migration failed.' }
}
npm run import:catalogue -w apps/api
./scripts/v1.ps1 -Action Database

# Only after the authorized administrator has signed in.
psql -X -w -v ON_ERROR_STOP=1 -v 'admin_uuid=<verified-uuid>' -f scripts/bootstrap-admin.sql

# Confirmed Cloudflare account and authorization required.
npm exec -w apps/api -- wrangler whoami
./scripts/v1.ps1 -Action Build
npm exec -w apps/api -- wrangler deploy --env=
./scripts/v1.ps1 -Action Smoke -BaseUrl 'https://<confirmed-worker-origin>'
```

## 14. Changed files / වෙනස් කළ ගොනු

- API media routes, provider and fixture delivery, public catalogue flags, SQL migration 004 and targeted media tests.
- Vite resource, reader and lesson download actions, and Playwright browser configuration and targeted tests.
- Catalogue importer reuse, disposable database verification, loopback load harness, release/private-data scan and production smoke script.
- Windows release and backup controls, administrator bootstrap, database preflight, local startup and operational runbooks.
- CI permissions and release checks, manually triggered GitHub deployment, architecture, storage decision, progress and this handover.

Work is in the local working tree alongside pre-existing edits. No commits, push, merge, rights change, provider sharing change or cloud deployment were performed.
