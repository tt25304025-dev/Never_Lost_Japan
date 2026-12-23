# Never Lost Japan — Backend Completion Report

10 December 2026 · `migration/v1-hono-vite`

## English

### Implementation

- Continued the Cursor Hono and React/Vite migration and kept the existing API response shapes used by the UI. The recovered catalogue, media, migration reports, legacy backups, and pre-existing untracked design reference were preserved. The frontend changes connect the existing Google sign-in and sign-out controls to the session.
- The Supabase-mode Worker now uses PostgreSQL for profiles, approval and bans, eligibility, catalogue queries, audit logs, and analytics. Migration 002 fixes the recursive profile RLS policies, limits user access to a small projection of their own profile, and restricts the catalogue and administrative RPCs to the server role.
- Supabase Auth validates bearer JWTs, including expiry. A verified Google identity is matched to the Supabase user UUID. User metadata supplies the display name. Authorization comes from the database on each authenticated request. New users start pending or receive approval from the Google eligibility list. Removing eligibility affects future approvals. Use the status endpoint to revoke an existing approval or ban an account.
- Admin operations cover user search, approval, ban and unban, eligibility, catalogue inspection and publication checks, and audit history. Admin writes and their audit records share a transaction. Daily active users are distinct approved accounts and administrators seen during the reporting day. Media statistics count authorized video-open grants. Reporting defaults to Asia/Tokyo.
- The importer loads all 2,664 records in a transaction and can be rerun without replacing previously reviewed database values. The catalogue uses normalized Japanese and English title and alias search, filtered pagination, stable UUIDs and codes, and teaching-order data. The admin response includes repair and review indicators. Raw provider IDs, file paths, source error text, and hashes stay private.
- Video watch and PDF read/download requests pass through storage adapters after account, publication, and rights checks. Real Drive and filesystem delivery is disabled. The local synthetic endpoint requires an approved session. The production Worker defaults to Supabase mode, rejects synthetic configuration, and uses a Cloudflare rate-limit binding set to 120 requests per 60 seconds per location. The local Worker uses a separate namespace. API runs without the binding use a bounded, per-isolate limiter.

### Verification

| Check | Result |
| --- | --- |
| Cursor baseline | 20 of 20 tests passed before implementation |
| API and PostgreSQL tests | 29 of 29 passed. The suite includes the 20 existing tests, 6 API regressions, and 3 PostgreSQL tests |
| Auth and authorization | API tests used mocked Supabase HTTP responses for expired JWTs, verified Google identity, and fresh ban status. The PostgreSQL tests exercised RLS, role changes, eligibility, audit, search, and event counting in PGlite |
| Full catalogue | Both migrations applied in local PGlite. The actual importer completed twice over loopback PostgreSQL protocol. The database held 1,937 videos, 727 PDFs, and 7 pending-review records. All 2,664 UUIDs, codes, teaching-order values, review states, and compared repair flags matched the source. All records were unpublished |
| Typecheck and production build | API typecheck passed. Vite typecheck and production build passed with default settings and with dummy public OAuth settings |
| Wrangler | Production and local Worker dry-runs passed. Local HTTP returned 200 for the built login page, health, the legacy N3 route, and a search with results. Anonymous admin statistics returned 401 |
| Privacy | Public projections and RLS tested. The OAuth-enabled Vite build passed the private field-name scan |
| Dependencies and CI | The workspace production dependency audit reported one critical and two high findings under the inactive Next.js workspace. CI was updated and its commands were exercised locally. Hosted GitHub Actions was not run |

### Endpoint inventory · API මාර්ග

For V1, prepend `/api/v1`. Existing unversioned paths are listed in full.

| Method and path | Access and purpose · ප්‍රවේශය සහ කාර්යය |
| --- | --- |
| `GET /health` | Public service and catalogue counts · සේවා තත්ත්වය සහ සම්පත් ගණන |
| `GET /levels`, `GET /courses?level=N3`, `GET /courses/:id/lessons?level=N3` | Public JLPT browsing · පාඨමාලා සහ පාඩම් |
| `GET /resources`, `GET /resources/:code`, `GET /search`, `GET /pdfs` | Public published metadata, search, and PDF listing · ප්‍රකාශිත සම්පත්, සෙවුම සහ PDF ලැයිස්තුව |
| `GET /me` | Signed-in account and status · ගිණුම සහ අනුමැති තත්ත්වය |
| `GET /resources/:code/access?op=watch`, `GET /resources/:code/access?op=read`, `GET /resources/:code/download` | Approved account and eligible media required · අනුමත ගිණුමක් සහ අවසර ලත් මාධ්‍යයක් අවශ්‍යයි |
| `GET /media/synthetic/:code` | Approved local test account · අනුමත දේශීය පරීක්ෂණ ගිණුම |
| `GET /admin/users`, `PATCH /admin/users/:id/status` | Admin user search and approval, ban or unban · පරිශීලක සෙවුම, අනුමැතිය සහ තහනම් පාලනය |
| `GET /admin/statistics`, `GET /admin/audit` | Admin statistics and audit history · පරිපාලන සංඛ්‍යාලේඛන සහ විගණන සටහන් |
| `GET /admin/resources`, `PATCH /admin/resources/:code/publication` | Admin catalogue search and publication checks · සම්පත් සෙවුම සහ ප්‍රකාශන පාලනය |
| `GET /admin/eligible-accounts`, `POST /admin/eligible-accounts`, `DELETE /admin/eligible-accounts/:email` | Admin Google eligibility management · සුදුසුකම් ලත් Google ගිණුම් පාලනය |
| `GET /api/health`, `GET /api/jlpt/:level`, `GET /api/course/:level/:courseSlug`, `GET /api/lesson/:level/:courseSlug/:lessonId` | Existing Vite compatibility routes · Vite යෙදුම භාවිත කරන පවතින මාර්ග |

### Startup and frontend integration · ආරම්භ කිරීම සහ frontend සම්බන්ධතාව

From the workspace root, install dependencies and build the Vite assets before starting the Worker. Run the two dev commands in separate terminals.

```powershell
npm ci
npm --prefix apps/web-vite run build
npm run dev:api
# Separate terminal
npm --prefix apps/web-vite run dev
```

The Worker listens on 8787 and the Vite dev server on 5173. Vite proxies `/api` to the Worker. Replay local validation with `npm test`, `npm run typecheck`, `npm run build:api`, and `npm run import:catalogue -w @neverlost/api` with `SUPABASE_DB_URL` unset for an import preview.

For an authorized Supabase database, apply both migrations in numerical order on a new database, or apply only 002 if 001 is already installed. With `SUPABASE_DB_URL` populated securely, the following PowerShell commands use the PostgreSQL client and the existing importer.

```powershell
psql $env:SUPABASE_DB_URL -v ON_ERROR_STOP=1 -f apps/api/migrations/001_init.sql
psql $env:SUPABASE_DB_URL -v ON_ERROR_STOP=1 -f apps/api/migrations/002_backend_foundation.sql
npm run import:catalogue -w @neverlost/api
```

- Set Worker bindings `AUTH_MODE=supabase`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Wrangler local bindings can go in the ignored `apps/api/.dev.vars.local`. Keep `DEV_EXPOSE_CATALOGUE_METADATA=false` on production. Hosted production settings belong in the Worker configuration and secret store.
- Configure Google as the sign-in provider for this app and allow the application’s `/login` callback. Set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the browser build. Leave `VITE_API_URL` empty for same-origin requests or use an API origin with an explicit matching `CORS_ORIGINS` entry on the Worker. The Vite client manages the PKCE OAuth session and passes its access token to the API. [Supabase Google sign-in documentation](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- After a first verified sign-in creates the owner’s profile, use an authorized database session to set that specific Supabase UUID to `role='admin', status='administrator'` and set `approved_at` and `updated_at`. The API cannot grant the admin role.
- Use `page` and `pageSize` for resource, user, and audit lists. `pageSize` is at most 100. Search accepts `q`, `type`, `level` and `category`. Use authenticated fetches for `/me`, media authorization and admin routes. A 401 indicates that the client needs a valid session. A 403 represents a policy denial. Use the returned media capability if present. Backend email/password registration, login, and refresh endpoints are outside the Google OAuth contract. The existing UI still shows those legacy controls.

### Remaining external blockers

- Supabase is at the reported 2/2 free project limit. Live migration, import and PostgREST integration await an authorized project.
- Google OAuth provider credentials and callback allowlisting are pending. The end-to-end Google login and refresh cycle still needs a live verification.
- The permanent Cloudflare deployment is pending. Dry-runs validated packaging and bindings locally.
- Video/PDF distribution rights and storage authorization remain unverified. Real content delivery is disabled. No remote changes, spending, push, or merge were performed.

## සිංහල

### සම්පූර්ණ කළ කාර්යය

- Cursor හි Hono සහ React/Vite සංක්‍රමණය අඛණ්ඩව ඉදිරියට ගෙන ගියෙමු. මුල් UI සැලසුම, ප්‍රතිසාධනය කළ සම්පත් ලැයිස්තු සහ මාධ්‍ය, පරණ පිටපත් සහ පවතින සැලසුම් යොමු ගොනු සුරැකිණි. Google පිවිසුම සහ ඉවත්වීම දැනට පවතින UI පාලක සමඟ සම්බන්ධ කර ඇත.
- Supabase මාදිලියේදී පරිශීලක පැතිකඩ, අනුමැතිය, තහනම් තත්ත්වය, Google ගිණුම් සුදුසුකම්, සම්පත් සෙවුම, විගණන සටහන් සහ සංඛ්‍යාලේඛන PostgreSQL තුළ පවතී. RLS මඟින් ගිණුම් දත්ත සීමා කරයි. පරිපාලන වෙනස්කම් සහ ඒවායේ විගණන සටහන් එකම transaction එකක ලියයි.
- Supabase Auth මඟින් JWT සහ එහි කල් ඉකුත්වීම පරීක්ෂා කරයි. තහවුරු කළ Google ගිණුමක හැඳුනුම සහ Supabase UUID භාවිත කරයි. ආරක්ෂිත ඉල්ලීම් සඳහා ගිණුමේ වත්මන් තහනම් සහ අනුමැති තත්ත්වය සේවාදායකය පරීක්ෂා කරයි. දැනට අනුමත ගිණුමක අවසරය ඉවත් කිරීමට status endpoint එක භාවිත කළ යුතුය.
- ජපන් සහ ඉංග්‍රීසි සෙවුම, පෙරහන්, පිටුකරණය, ඉගැන්වීම් අනුපිළිවෙළ සහ UUID පවත්වා ඇත. සැබෑ වීඩියෝ සහ PDF බෙදාහැරීම අක්‍රියයි. මාධ්‍ය දත්තවල පුද්ගලික ගොනු මාර්ග සහ ගබඩා හැඳුනුම් API ප්‍රතිචාරවලින් ආරක්ෂා වේ.

### පරීක්ෂණ ප්‍රතිඵල

- ආරම්භයේදී පරීක්ෂණ 20/20 සාර්ථක විය. අවසානයේ 29/29 සාර්ථක විය. ඒ අතර API ආරක්ෂණ පරීක්ෂණ 6ක් සහ PostgreSQL පරීක්ෂණ 3ක් අලුතින් එක් විය.
- දේශීය PGlite දත්තගබඩාවට migrations දෙකම යොදා catalogue importer එක දෙවරක් ධාවනය කළෙමු. වීඩියෝ 1,937ක් සහ PDF 727ක් සමඟ සම්පත් 2,664ක් පැවතිණි. සමාලෝචනය බලාපොරොත්තු වන වාර්තා 7ක් තිබිණි. UUID, සම්පත් කේත, ඉගැන්වීම් අනුපිළිවෙළ සහ සසඳන ලද review/repair සලකුණු මූලාශ්‍රය සමඟ ගැළපිණි.
- API typecheck, Vite typecheck සහ production build, Wrangler dry-run දෙක සහ දේශීය HTTP පරීක්ෂණ සාර්ථකයි. Google සහ Supabase HTTP ප්‍රතිචාර සඳහා API පරීක්ෂණවල mock ප්‍රතිචාර භාවිත විය. අක්‍රීය Next.js workspace එකට අදාළ dependency audit සොයාගැනීම් තුනක් පවතී.

### ක්‍රියාත්මක කිරීම සහ ඉතිරි බාධක

ඉහත startup කොටසේ විධාන අනුව Worker එක 8787 සහ Vite එක 5173 මත ආරම්භ කරන්න. Google පිවිසුම සඳහා browser එකට public Supabase URL සහ key එක ලබා දෙන්න. සේවාදායක රහස් යතුර Worker හි පමණක් තබන්න. මාධ්‍ය සහ පරිපාලන ඉල්ලීම් වලදී access token එක යවන්න. Endpoint ලැයිස්තුව ඉහත ද්විභාෂා වගුවේ දක්වා ඇත.

Supabase නොමිලේ ව්‍යාපෘති සීමාව 2/2 යි. අවසර ලත් Supabase ව්‍යාපෘතියක්, Google OAuth සැකසුම්, ස්ථිර Cloudflare යෙදවීම, සහ මාධ්‍ය බෙදාහැරීමේ අයිතිවාසිකම් සහ ගබඩා අවසරය තවම අවශ්‍යයි. Hosted Supabase සහ Google OAuth සම්පූර්ණ ප්‍රවාහය තහවුරු කිරීම ඉතිරියි. දුරස්ථ යෙදවීමක්, වියදමක්, push කිරීමක් හෝ merge කිරීමක් සිදු කර නැත.
