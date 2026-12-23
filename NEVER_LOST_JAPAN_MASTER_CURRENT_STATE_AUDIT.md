# Never Lost Japan | Master current-state audit

## 1. Executive summary

**Hold public launch.** The deployed shell and catalogue respond. Only two synthetic teaching samples are published. None of the 1,937 educational videos or 727 educational PDFs is marked rights-approved, eligible, published or downloadable. Seven require review. These are **VERIFIED LIVE** database flags, not a legal assessment. The public site is suitable for limited pilot investigation. It cannot currently deliver the advertised library.

**Preserve the workspace before development.** Local HEAD, GitHub and the working tree represent different states. Hosted Supabase exposes functions absent from the current remote migration tree. Rebuilding solely from GitHub risks losing the working authorization and media implementation. The deployed Worker revision is unknown. Five public frontend files match existing local build files byte for byte.

**No confirmed critical security defect** within the inspected evidence. Highest operational risks are release reproducibility, rights, storage availability and incomplete account revocation procedures. Do not interpret anonymous endpoint checks as authenticated end-to-end assurance.

## 2. Audit date and scope

23 December 2026 UTC, starting 17:55:20 by workspace clock. Root `C:\Projects\Never Lost Japan`. Scope covers the active npm workspaces, migration and recovery evidence, Git history, hosted read surfaces, historical reports, QA, operations and planning for approximately 150 daily students. All scores and recommendations are audit judgments. No implementation.

## 3. Verification methodology

- **VERIFIED LIVE** means a current GET, remote Git query or hosted aggregate. **VERIFIED SOURCE CODE** means the working tree, including untracked source. **VERIFIED CONFIGURATION** covers files, lock resolution, local snapshots and generated output. **VERIFIED AUTOMATED TEST** applies only to the three cases executed in §17.
- **HISTORICAL REPORT ONLY** identifies earlier claims. **PARTIALLY VERIFIED** means an observable subset. **NOT VERIFIED** indicates no sufficient check. **BLOCKED** marks missing access or a write requirement. **NOT IMPLEMENTED** means absent in the inspected active implementation.
- Unless separately marked, implementation tables and diagrams are VERIFIED SOURCE CODE, local inventories are VERIFIED CONFIGURATION and hosted counts are VERIFIED LIVE. Paths use A = apps/api/src, W = apps/web-vite/src, M = apps/api/migrations. Line numbers refer to the existing working tree.
- Read Git without optional locks, compared remote refs and GitHub metadata, inspected scripts before use, parsed all nine root reports, matched recovery IDs in memory, inspected Supabase OpenAPI and Google provider settings and paged the STABLE catalogue RPC via GET. Compared public HTTP response bodies in memory. No student rows requested. No private references printed.

## 4. Access limitations

|Surface|Boundary|
|---|---|
|GitHub|Remote ref, tree and comparison to cached parent available. Direct HEAD comparison returned 404. No fetch or checkout.|
|Supabase|Configured HTTPS project responded with matching totals and pilot codes. Exact Worker binding identity unconfirmed. Direct DB setting empty. A read-only client attempt returned ECONNREFUSED without a SQL result. No catalogue of applied migrations, effective grants, policy definitions, backup history or billing verified.|
|Cloudflare|Public app accessible. Local Wrangler credential expiry predates audit. No refresh, secret retrieval, account metrics or deployment API changes.|
|Drive|No direct authenticated Drive listing or media reads. Only local inventory and hosted reference evidence. Worker credential scope, shares and account isolation unverified.|
|Identity and QA|Login, authenticated app requests and grant issuance can create profiles, events or audit records. Excluded. No admin changes, test account provisioning, builds, load, native-device testing or restore. No credentials reproduced.|

## 5. Git and workspace state

**VERIFIED CONFIGURATION** — branch `migration/v1-hono-vite`, origin `https://github.com/tt25304025-dev/Never_Lost_Japan.git` for fetch and push. Local commits on 10 December 2026 UTC:

|Time|SHA|Subject|
|---|---|---|
|18:57:28|2c3d0e8c64f21a93b9f8b6d8bdb021d457762f8b|Update V1 report with pushed migration branch URL|
|18:56:10|dafc959488935ed56a0880364df3f4fd937da1e6|Add audit docs and content-manager tooling references|
|18:56:01|7364505131b2471ed463af42ef26193019bea439|Ship Hono+Vite V1 migration with Workers preview path|

**VERIFIED LIVE** — git ls-remote returned `703de26900c9ca3e1929078579369f5f2a911786`, README commit dated 17 December 16:41:26 UTC. GitHub compare from cached upstream dafc959 to that tip reported diverged, 2 ahead and 1 behind, base 7364505. Remote includes 87d9514 (similar tooling subject). Adding the local report commit implies two unique commits each by ancestry. Patch equivalence unknown. Local status “ahead 1” describes stale tracking data only.

Pre-report status had 69 modified, 8 deleted, 55 grouped untracked entries, no staged changes. Full expanded list in §26. Remote recursive tree shows only 001 under API migrations and api.test.ts among API test suites. CI edits, routes, lock changes, migrations 002–006, repository adapter, pilot modules, browser tests and deployment workflow need reconciliation. Do not reset this tree.

## 6. Architecture

### System

```mermaid
flowchart LR
 B[Browser and PWA] -->|navigation| S[Workers static assets]
 S --> R[React SPA]
 R -->|same origin API| H[Hono Worker]
 R -->|PKCE| U[Supabase Auth]
 H -->|getUser| U
 H -->|service role RPC| P[(Supabase PostgreSQL)]
 H -->|service account assertion| G[Google token endpoint]
 H -->|private byte requests| D[Drive v3]
 H -. local synthetic mode .-> I[Memory store and fixtures]
```

A/index.ts:6–20 dispatches non-API paths to ASSETS. A/app.ts:14–75 creates one Hono application with legacy and v1 routers. Local synthetic identity and fixtures coexist with the production Supabase adapter. Vite proxies /api to port 8787 by default. No separate production Express, Next, Spring or MySQL service is required by these entry points.

### Google OAuth

```mermaid
sequenceDiagram
 participant B as Login page
 participant S as Supabase Auth
 participant G as Google
 participant H as Hono
 B->>S: signInWithOAuth PKCE
 S->>G: Google consent
 G-->>S: Identity
 S-->>B: Redirect to /login with code
 B->>S: SDK exchanges code and restores session
 B->>H: Bearer request
 H->>S: getUser and check verified Google identity
 H->>H: Resolve profile via nl_profile
 H-->>B: User state or denial
```

### Approval and authorization

```mermaid
flowchart TD
 I[Confirmed matching Google identity] --> F{Existing profile?}
 F -->|No| E{Eligible email?}
 E -->|Yes| A[Approved]
 E -->|No| P[Pending]
 P -->|Admin approves or adds eligibility| A
 F -->|Yes| K[Check email and Google subject]
 K --> S{Stored status}
 S -->|Pending or banned| X[Deny media]
 S -->|Approved or administrator| C[Check publication, rights and pilot policy]
 A --> C
 C --> D{Download?}
 D -->|Yes| L[Require download_allowed]
 D -->|No| O[Check media operation and type]
```

### Secure video

```mermaid
sequenceDiagram
 participant V as Native video and React
 participant H as Hono
 participant P as Supabase
 participant D as Drive
 V->>H: Bearer access request for watch
 H->>P: Resolve profile, catalogue and mapping
 H->>P: Record authorized grant
 H-->>V: Signed 120 second capability
 V->>H: Capability and byte range
 H->>P: Recheck account, resource and private reference
 H->>D: Authorized media GET with range
 D-->>H: Body and range headers
 H-->>V: Stream 200 or 206
 V->>H: Renew with session and existing grant before expiry
```

### PDF

```mermaid
flowchart LR
 B[Reader] --> G[Bearer read grant]
 G --> P[PDF.js worker]
 P --> H[PDF route checks grant and current policy]
 H --> R{Private reference}
 R -->|Drive ID| D[Drive proxy]
 R -->|No Drive ID| M[In-memory bytes if populated]
 M -->|Absent| X[Unavailable]
 D --> C[Single page canvas]
 M -->|Present| C
 B -->|Separate download permission| A[Attachment response via grant]
```

### Admin

```mermaid
flowchart LR
 A[AdminDashboardPage] --> B[Bearer and admin status check]
 B --> Q[Users, statistics, audit, resources, eligibility]
 B --> M[Validated mutations]
 M --> N[nl_admin_change locks and rechecks actor]
 N --> T[Target update and audit in transaction]
 T --> R[Refresh UI]
```

### Database relationships

```mermaid
erDiagram
 AUTH_USERS ||--o| PROFILES : identifies
 PROFILES o|--o{ ELIGIBLE_GOOGLE_ACCOUNTS : creates
 PROFILES o|--o{ ADMIN_AUDIT_EVENTS : acts
 PROFILES ||--o{ DAILY_ACTIVITY_EVENTS : generates
 PROFILES ||--o{ AUTHORIZED_VIDEO_OPEN_EVENTS : opens
 COURSES ||--o{ SECTIONS : contains
 SECTIONS ||--o{ LESSONS : orders
 RESOURCES ||--o| RESOURCE_SOURCES : maps
 RESOURCES ||--o| SEARCH_INDEX : indexes
```

Only declared foreign keys shown. Lesson and video event resource UUIDs are logical links. Eligibility is matched by email. Current course browsing reconstructs structure from resource metadata.

## 7. Project structure and tooling

```text
.
├── .github/workflows/                  ci.yml and manual deploy.yml
├── apps/
│   ├── api/                            active Worker
│   │   ├── src/                        lib, media, middleware, repositories,
│   │   │                               routes, schemas, services, types
│   │   ├── fixtures/ migrations/ scripts/ tests/
│   │   └── dist/ dist-local/ .wrangler/ node_modules/   generated
│   ├── web-vite/                       active SPA
│   │   ├── src/                        components, lib, pages, styles
│   │   ├── public/ e2e/ scripts/
│   │   └── dist/ dist-test/ test-results/                generated
│   └── web/                            legacy Next app, own lock and .next
├── archive/legacy-runtime/             removal inventory
├── NeverLost_Recovery/                 restricted snapshots and catalogues
├── docs/                               architecture, design-reference,
│                                       frontend-verification, production-readiness
├── scripts/                            v1.ps1, SQL checks/bootstrap, backup/
├── supabase/                           .temp and migrations directory
├── tools/content-manager/              drive-rename, pdf-catalogue,
│                                       resource-catalogue, media-integration
├── node_modules/                       generated
└── package.json, package-lock.json, .gitignore and historical reports
```

Recovery includes checksums, course_structure, database_catalogue, mapping_files, metadata_generators, original_metadata, reports, upload_evidence, prediction and timestamped recovery trees, LV02B8 Drive, LV02C PDF, LV02D unified snapshots and media-integration state. Keep separate from release inputs. Archive inventory documents prior runtime removal. Old Next pages, starter public SVGs, local fixtures and legacy API compatibility can look like active duplicates. Only the compatibility router is explicitly mounted in production.

Root npm workspaces select api and web-vite. dev:api runs Wrangler local, dev:web Vite, build:web typechecks then bundles, build:api performs a Wrangler dry-run into dist. Root test, typecheck and lint:api target API only, lint is tsc --noEmit. Web has separate typecheck, build:test, preview and test:e2e. Tools include TSX, Vitest, PGlite, Playwright, Python, PowerShell and SQL. API scripts generate fixtures, import/verify catalogue, check release and deployment, and simulate local load. Content tools export PDFs and unified metadata, plan Drive renames and manage pilot state. Several have write modes. No such operation was run.

## 8. Frontend inventory

**VERIFIED CONFIGURATION** — root package-lock.json resolves React and DOM 19.3.1, react-router-dom 7.18.7, Vite 7.3.8, TypeScript 5.9.3, Tailwind and PostCSS plugin 4.3.5, framer-motion 12.43.0, lucide-react 1.89.0, pdfjs-dist 6.5.438, vite-plugin-pwa 1.3.0, Supabase JS 2.120.0 (optional web dependency) and Playwright 1.65.2. These are lock versions, not attestation of the deployed packages.

W/main.tsx:1–14 mounts StrictMode, BrowserRouter, SessionProvider and App. W/App.tsx defines lazy pages and redirects. W/lib/session.tsx:8–40 handles focus restoration, cancellation and logout. Component state and URL filters drive views. W/lib/api.ts and auth.ts wrap JSON, typed errors, bearer requests and media URLs. useLoad, PageFrame, Loading and Problem coordinate pending and failed views.

All implemented rows below are VERIFIED SOURCE CODE. B = related Playwright scenario present, V = visual specification, H = historical evidence only, – = no test established. None of these browser cases ran here. Paths are relative to W, page names omit .tsx.

|Feature and route|Evidence and state|Test|Limit and next check|
|---|---|---|---|
|Home /|pages/HomePage, HeroSection, CategorySection, PopularTopics, TrendingVideos|V|Check empty catalogue and promotional links against actual availability|
|Japanese and creator|pages/JapanesePage, NihongoMoriPage, TeacherCard, CourseCard under /japanese and /japanese/nihongo-mori|V|Check creator navigation on small phones|
|N1, N2, N3|pages/JlptN1Page, JlptN2Page, JlptN3Page at creator/jlpt-n1 through n3|B|No published educational lessons. Validate all levels after clearance|
|Courses|JlptN1CoursePage, JlptN2CoursePage, JlptN3CoursePage at /:courseSlug beneath level|B|Verify sort and duplicate titles with real data|
|Lessons|JlptN1LessonPage, JlptN2LessonPage, JlptN3LessonPage at nested /lesson/:lessonId. LegacyChapterRedirectPage for N1 chapter/:id|B|Verify deep links and previous/next boundaries|
|Search /search|SearchPage and components/ResourceBrowser, filters, aliases and paging|B|Check stale responses, Japanese input and sparse English titles|
|PDF library /library/pdfs|PdfLibraryPage, ResourceBrowser|B|Only pilot visible. Verify N4/N5 and multilevel filters|
|Resource detail /resources/:code|ResourcePage, ReaderPage with /read and /watch|B|Retest withdrawn codes and back navigation|
|Video and fullscreen|components/video/VideoJsPlayer.tsx:4–31 uses native controls, playsInline, metadata preload, restores position on URL change|B H|Fullscreen delegated to browser. Verify mobile seek, pauses and renewal|
|PDF reading, multipage, zoom, fullscreen|components/PdfViewer.tsx:7–100, worker, one canvas, page selection, fit and fullscreen|B H|Hosted pilot one page only. Test large Japanese documents|
|PDF and video downloads|components/MediaAccess.tsx:68–92, lib/api.ts:112–128 request separate download grant|B H|Client suggests .webm for video, proxy defaults .mp4. Check browser filename and actual type|
|Google login|pages/LoginPage, lib/auth.ts:33–107, /register redirects to /login|H|Test callback failure, session expiry and safe return|
|Account dashboard|pages/DashboardPage, /account and /dashboard, approval status, refresh and sign-out|B|Limited personal dashboard. No learning history found|
|Admin /admin|pages/AdminDashboardPage:14 onward, confirmations, users, statistics, eligibility, publication and audit|B H|Check two distinct roles on hosted staging|
|Mobile navigation and layout|Header, BottomNav, Japanese-specific navigation, styles/globals.css, responsive hero images|B V|Visual suite targets 320, 375, 390, 768, 1024, 1440 px. Validate physical devices|
|Errors and accessibility|App /403 and wildcard, PageFrame, reader alerts, aria labels and dialog|B|No full keyboard, screen-reader, caption or PDF text-layer assurance|
|PWA|vite.config.ts:9–45, index.html, public/icons|B|Verify install, update from old caches and offline sign-out|
|Continue watching, completion, course progress, bookmarks, favorites, recently watched|NOT IMPLEMENTED as durable features. Player ref survives source replacement only. Video opens are events|–|Treat each as optional. Define persistence and privacy first|

Design continuity is PARTIALLY VERIFIED by parallel Next and Vite page families, dark/gold player styling, seven design references and thirteen verification images. No pixel comparison or original design sign-off. Deleted ContinueLearning and filter components are workspace changes, not proof of a previously working persisted feature.

Workbox auto-update generates a standalone manifest with 192/512 and maskable icons. Shell JS/CSS, icons and logo are precached with PDF worker/viewer exclusions. Navigation fallback excludes API and auth. Same-origin images use stale-while-revalidate, 50 entries for 30 days. No private byte runtime cache rule found. Offline shell does not imply offline lessons.

## 9. Backend API inventory

Lock resolves Hono 4.13.24, Zod 4.6.7, postgres 3.4.7, Supabase JS 2.120.0, Wrangler 4.173.0, Vitest 5.1.2 and PGlite 0.6.3. A/app.ts:19–45 handles allowlisted CORS/preflight, 16,384-byte body limit and request context. A/middleware/security.ts:37–74 sets request IDs, no-store and safety headers, applies IP limiting before authentication and chooses repository. A/schemas/common.ts limits pages to 1,000,000, page size to 100 and search text to 200. Zod/Syntax errors map to 400, auth 401/403, missing 404, throttling 429 with Retry-After, provider or DB faults generally 503. A/lib/errors.ts and app.ts redact unexpected failures and log 5xx code and request ID.

All explicit routes shown. OPTIONS is middleware. Source files under A/routes. Source = VERIFIED SOURCE CODE. Live codes = VERIFIED LIVE for stated request only. Coverage indicates related suites, including indirect UI/service coverage, not line coverage or proof of each method being asserted. U api, F foundation, D media-drive, P media-pdf, B browser flows. Approved* includes administrator, subject to §11. Grant renewal requires the current bearer and valid prior grant.

|Method|Endpoint|Purpose|Authentication|Required role|Source file|Test coverage|Status|
|---|---|---|---|---|---|---|---|
|GET|/api/v1/health|Service and counts|None|Public|v1.ts:63|U|Live 200|
|GET|/api/v1/levels|Browse levels|None|Public|v1.ts:78|B|Source|
|GET|/api/v1/courses|Courses by level|None|Public|v1.ts:85|B|Source|
|GET|/api/v1/courses/:id/lessons|Course lessons by level|None|Public|v1.ts:92|B|Source|
|GET|/api/v1/resources|Paged metadata|None|Public|v1.ts:102|U|Live 200|
|GET|/api/v1/resources/:code|Public detail|None|Public|v1.ts:118|U|Live 200|
|GET|/api/v1/resource-filters|Filter choices|None|Public|v1.ts:133|B|Source|
|GET|/api/v1/search|Published search|None|Public|v1.ts:139|U B|Source|
|GET|/api/v1/pdfs|PDF list|None|Public|v1.ts:166|B|Live 200|
|GET|/api/v1/me|Current profile|Bearer|Any session|v1.ts:177|U|Guest 401|
|GET|/api/v1/resources/:code/access|Issue operation grant|Bearer|Approved*|v1.ts:183|U D P|Source|
|GET|/api/v1/resources/:code/download|Issue download grant|Bearer|Approved*|v1.ts:194|D P|Source|
|GET|/api/v1/resources/:code/capability/renew|Renew existing grant|Bearer + grant|Approved*|v1.ts:204|D P|Source|
|GET|/api/v1/media/pdf/:code|Read or download bytes|Grant|Approved*|v1.ts:220|P|Source|
|GET|/api/v1/media/drive/:code|Stream or download bytes|Grant|Approved*|v1.ts:278|D|Source|
|GET|/api/v1/media/synthetic/:code|Local bytes|Local identity or watch grant|Approved|v1.ts:328|F|Local only|
|GET|/api/v1/admin/users|List users|Bearer|Admin|v1.ts:354|B|Source|
|PATCH|/api/v1/admin/users/:id/status|Change status|Bearer|Admin|v1.ts:365|U B|Source|
|GET|/api/v1/admin/statistics|Aggregate statistics|Bearer|Admin|v1.ts:375|U|Guest 401|
|GET|/api/v1/admin/resources|List all resources|Bearer|Admin|v1.ts:381|B|Source|
|PATCH|/api/v1/admin/resources/:code/publication|Publish or withdraw|Bearer|Admin|v1.ts:397|B|Source|
|GET|/api/v1/admin/audit|List events|Bearer|Admin|v1.ts:407|B|Source|
|GET|/api/v1/admin/eligible-accounts|List eligibility|Bearer|Admin|v1.ts:417|B|Source|
|POST|/api/v1/admin/eligible-accounts|Add or update eligibility|Bearer|Admin|v1.ts:423|B|Source|
|DELETE|/api/v1/admin/eligible-accounts/:email|Remove eligibility|Bearer|Admin|v1.ts:432|B|Source|
|GET|/api/health|Legacy count|None|Public|legacy.ts:14|U|Live 200|
|GET|/api/jlpt/:level|Level listing|None|Public|legacy.ts:26|U|Source|
|GET|/api/course/:level/:courseSlug|Course detail|None|Public|legacy.ts:34|U|Source|
|GET|/api/lesson/:level/:courseSlug/:lessonId|Lesson detail|None|Public|legacy.ts:46|U|Source|

The legacy health field “lessons” counts all resources, including PDFs. A/routes/catalogue-context.ts:6–22 loops through 500 video rows at a time, including for course summaries. Search always requests published records. Legacy and v1 browse operations share services. Memory and SQL implementations plus separate byte routes duplicate checks. Maintain contract tests for policy parity. GET access and renewal have accounting side effects.

## 10. Database schema and migration status

**VERIFIED SOURCE CODE** — M/001_init.sql lines below, amended by 002–006. PK = primary key, FK = foreign key, U = unique, ts = timestamptz, j = jsonb. Unless marked, names grouped before a type share it. Public except the last three private tables.

|Table and line|Columns and constraints|
|---|---|
|profiles 14|id uuid PK FK auth.users cascade, email text U, full_name, role, status, google_sub, banned_reason text, banned_at, approved_at, created_at, updated_at ts. Student/admin role and five checked statuses|
|eligible_google_accounts 29|id uuid PK, email text U, note text, created_by uuid FK profiles, created_at ts|
|courses 37|id uuid PK, level_code N1–N5, slug, title, description, image_url text, sort_order int, U(level_code,slug)|
|sections 48|id uuid PK, course_id uuid FK courses cascade, external_section_id, title text, sort_order int, U(course_id,external_section_id)|
|lessons 57|id uuid PK, section_id uuid FK sections cascade, resource_id uuid, external_lesson_id int, title and number_str text, sort_order int, has_video bool, U(section_id,external_lesson_id)|
|admin_audit_events 114|id uuid PK, actor_user_id uuid FK profiles, action, resource, ip, user_agent text, details j, created_at ts|
|daily_activity_events 125|id uuid PK, user_id uuid FK profiles cascade, event_type text, occurred_at ts, reporting_date_tokyo date|
|authorized_video_open_events 136|id uuid PK, user_id uuid FK profiles cascade, resource_id uuid, resource_code text, occurred_at ts, reporting_date_tokyo date|
|resources 69|resource_id uuid PK, public_resource_code text U, resource_type video/pdf, japanese_title, english_title, jlpt_level N1–N5, category, subcategory, title_confidence, review_status, distribution_rights_status, storage_provider text, search_aliases and jlpt_levels text[], course, section, teaching_order j, publication_eligible, is_published, download_allowed bool|
|resource_sources 95|resource_id uuid PK FK resources cascade, private_storage_reference and source_metadata j|
|search_index 106|resource_id uuid PK FK resources cascade, normalized_terms text[], search_text text added 002|

The resource_catalogue_private schema is separated from clients. app_private is declared. Eligibility requires verified_approved and no pending_review. Published implies eligible. preserve_resource_identity_before_update invokes preserve_resource_identity to freeze UUID, code and type (001:148–168). In addition to PK/U indexes, 001:101–146 adds partial unique video lesson identity on source level/course/lesson, GIN terms, daily and video date/user indexes. 002:25–46 deduplicates daily events then adds unique day/user/type, audit and profile ordering, video level, multilevel GIN, public filter and pg_trgm GIN search. Never replay deduplication blindly.

RLS is enabled on all eleven tables (001:169 onward). Initial self/admin profile policies are replaced in 002:6–23 by self-only SELECT on id, email, full_name, role, status. Initial public course/section/lesson, admin eligibility/audit and self/admin activity/open policies remain subject to revoked client table grants. No general private client policy. Service role has broad operational access, private SELECT and constrained publication UPDATE. is_admin and is_approved_user use auth.uid(). Server RPC permissions and the SECURITY DEFINER private lookup require particular care. Hosted OpenAPI names do not establish effective RLS.

|Local migration|Purpose and hosted evidence|Applied status|
|---|---|---|
|001_init.sql|pgcrypto, schemas, base objects. All eight public tables and two helper functions visible via service OpenAPI|PARTIALLY VERIFIED|
|002_backend_foundation.sql|pg_trgm, grants, invoker view, nl_catalogue, nl_profile, nl_users, nl_admin_change, nl_audit, nl_eligible_accounts, nl_statistics, nl_record_media. All names visible and catalogue works|PARTIALLY VERIFIED|
|003_frontend_queries.sql|nl_catalogue_subcategory, revised statistics, nl_resource_filters names visible|PARTIALLY VERIFIED|
|004_download_permission.sql|download_allowed defaults false, api_resources projection, new recording guard. Hosted flag returned|PARTIALLY VERIFIED|
|005_private_storage_lookup.sql|nl_private_storage SECURITY DEFINER, pg_catalog search path, revoked for client roles and granted to service_role. Pilot lookups successful|PARTIALLY VERIFIED|
|006_pdf_media_recording.sql|Replaces existing nl_record_media signature, permits pdf_storage for supported PDF rows. Earlier live PDF recording reported. Cannot distinguish body via OpenAPI|NOT VERIFIED|

No later SQL sequence found in M or supabase/migrations. **BLOCKED** for exact applied versions, checksums, live trigger/index definitions and migration ledger. Require read-only DBA comparison of definitions and grants before deployment. A successful read RPC does not validate mutation behavior.

## 11. Authentication and authorization

**VERIFIED LIVE** — Supabase settings report Google enabled. Guest /me and admin statistics both returned 401. **VERIFIED SOURCE CODE** — W/lib/auth.ts:33–107 initializes persistent PKCE with automatic refresh, stores return destination, redirects to /login, restores via SDK, sends bearer with cache disabled, retries once after 401 refresh and signs out locally. Callback allowlist, actual token lifetimes, provider consent and cross-device logout are NOT VERIFIED.

A/repositories/supabase.ts:36–84 uses separate Auth and service clients without server session persistence. It validates bearer with getUser and requires confirmed email plus matching verified Google identity. nl_profile (002:88–115) serializes first sign-in by email, stores identity, rejects drift and records daily activity for approved/admin. Admin checks require both role admin and status administrator (A/services/auth.ts:83–105). Bootstrap SQL is separate. Client metadata does not assign role.

|Action|Guest|Pending or authenticated|Approved|Banned|Administrator|
|---|---|---|---|---|---|
|Public published metadata and health|Yes|Yes|Yes|Yes|Yes|
|Own /me and status with valid session|No|Yes|Yes|Yes|Yes|
|Issue or renew real media|No|No|Pilot email and code|No|Pilot code|
|Download grant|No|No|Same plus flag|No|Same plus flag|
|Users, statistics, eligibility, audit, all resources|No|No|No|No|Yes|
|Approve, ban, unban, publish|No|No|No|No|Guarded, no self status change|
|Assign admin role through API|No|No|No|No|No|

This matrix describes identity-based grants. Bytes can be fetched using a valid capability alone. The server reloads the named profile when no session accompanies it and rejects a conflicting supplied user. A holder can therefore use a still-valid URL independently of their own session. Ban or withdrawal should stop subsequent requests, without recalling buffered bytes. Eligibility upsert can approve pending profiles. Deletion only removes the eligibility record (002:156–168). Explicit status change is needed to revoke an existing approval.

**HISTORICAL REPORT ONLY** — administrator /me, statistics, media, guest media denial, expired/tampered denial and unpublished 404 in LIVE_MEDIA_PILOT_FINAL_REPORT.md:54–104. Approved non-admin, pending, banned and unrelated-account pilot access remain unverified live. Local scenario inventory in §17.

## 12. Educational content inventory

**VERIFIED LIVE** — six GET pages at offsets 0–2500, limit 500, visible_only false. Primary level is used to avoid double counting. “Mapped” means nonempty JSON under M/004:6–19. Pilots are synthetic content despite real provider labels.

|Primary level|Type|Provider|Published|Unpublished|Pending review|Mapped|
|---|---|---|---:|---:|---:|---:|
|N1|video|google_drive|0|820|0|820|
|N2|video|google_drive|0|601|1|601|
|N3|video|google_drive|0|516|1|516|
|N1|pdf|local_filesystem|0|19|0|19|
|N2|pdf|local_filesystem|0|34|0|34|
|N3|pdf|local_filesystem|0|70|0|70|
|N4|pdf|local_filesystem|0|104|0|104|
|N5|pdf|local_filesystem|0|91|1|91|
|No single level|pdf|local_filesystem|0|409|4|409|
|Pilot, no level|video|google_drive|1|0|0|1|
|Pilot, no level|pdf|local_filesystem|1|0|0|1|
|Total|||2|2,664|7|2,666|

- 1,938 video rows and 728 PDFs include one pilot each. Exactly two rows each are eligible, verified_approved and download_allowed. Educational rights are unverified for 1,937 and unverified_local_only for 727. Review states sum to 1,935 renamed_verified, 722 organized, seven pending_review and two pilot_authorized. No missing reference flags. **Valid currently readable object count UNKNOWN.**
- All 2,664 educational UUID/code pairs match the local LV02D unified catalogue. Per-type UUIDs are unique. All videos have Japanese title, aliases, course, section and teaching order, all lack English title. Local composite level/course/source lesson identities are distinct across 1,937 rows with nine distinct course slugs. Only 126 have truthy source_order_corroborated. Check order against originals before treating the rest as independently corroborated.
- PDFs lack course, section and teaching order across 727. Japanese title absent on 573, English on 715, aliases present throughout. 396 have empty levels and 13 multiple levels. PDF classification extends beyond the advertised N1–N3 video paths. These are field counts, not a judgment on title quality.
- **VERIFIED CONFIGURATION** — local recovery mapping has 1,937 distinct Drive identifiers matching non-trashed saved entries and 727 distinct PDF hash values plus 81 duplicate path entries. Saved size sums are 210,336,513,804 bytes (195.89 GiB) and 10,844,823,824 bytes (10.10 GiB). No video content hashing or fresh PDF hash comparison. Same-content videos under different IDs remain possible.

## 13. Google Drive and secure media

**VERIFIED SOURCE CODE** — A/media/drive-auth.ts:4–125 creates an RS256 service account assertion with drive.readonly scope and one-hour assertion validity. Google token exchange uses up to three attempts, 15-second abort timers, retries for transient failures, in-flight coalescing and isolate memory cache using returned lifetime with five-minute refresh margin. Static token fallback is disabled in production. Scope limits API operations. Actual principal isolation and folder ACLs are NOT VERIFIED.

A/media/providers.ts:193–239 validates status, publication, eligibility, rights, type, review and download policy. pilot-access.ts:9–18 requires configured code and administrator or allowlisted approved email for non-synthetic providers. drive-capability.ts:4,44 onward signs a payload containing user, resource UUID, public code, operation and expiration with HMAC. It verifies signature, fields and expiration. W/components/MediaAccess.tsx:35–57 renews at lifetime minus 30 seconds (about 90 s). A/routes/v1.ts:204–218 binds renewal to current user and resource and repeats authorization.

A/routes/v1.ts:220–326 rechecks account, publication and pilot rules on bytes. A/media/drive-delivery.ts:13–74 forwards single byte ranges to Drive v3 alt=media, uses a 20 s fetch timer until headers, refreshes once after 401, maps 404/416 and sanitizes provider failures. It passes body, status, length and range headers, sets private no-store and adds attachment disposition for download. No guaranteed 206 when upstream ignores Range. No midstream timeout established.

**VERIFIED LIVE** — PILOT-VID-001 and PILOT-PDF-001 detail returned 200. Both private lookup results contained a Drive ID field. PDF also has checksum metadata. **HISTORICAL REPORT ONLY** — administrator range and seek 206 and renewal succeeded, one-hour wait was not performed (pilot report:54–85). **Educational collection is mapped only** for delivery assurance. Direct reads, missing objects, actual shares, codec support and sustained service account access are NOT VERIFIED.

## 14. PDF storage and reader

**PARTIALLY VERIFIED** — all 727 educational rows remain labelled local_filesystem. None is published. No educational migration to a working hosted backend was established. All relative primary paths failed existence checks from the project root. Recovery tree contains two PDFs, consistent with pilot material. Original external base directory unknown. This does not establish deletion. The pilot itself shows why provider labels cannot exclude an additional Drive copy.

A/media/providers.ts:126–174 requires matching PDF_STORAGE_PROVIDER and a usable reference. A/routes/v1.ts:254–276 uses Drive when a file ID is available, otherwise requires populated process memory (A/media/pdf-delivery.ts:3–40 supports ranges and 416). No Worker filesystem reader or persistent bucket binding found. W/components/PdfViewer.tsx:7–100 loads bundled PDF.js worker, disables XFA, handles load errors, observes width, renders one selected page at bounded scale, offers page controls, zoom, fit and Fullscreen API with error UI. Document load restarts on source change. Test renewal while zoomed on large files over mobile data. Pilot report:66–77 confirms only one page historically and fullscreen did not engage.

|Future choice|Advantages|Tradeoffs and controls|Complexity and relative spend|
|---|---|---|---|
|Private Drive|Existing proxy and service account pattern|Share narrowly, reconcile hashes, check quota, align provider selector and ID mappings|Medium, low incremental if capacity exists|
|Private Cloudflare R2|Worker-native access, predictable object keys and range support|New binding and adapter, private-only bucket, integrity manifest and restore copy|Medium, low storage plus operations at this size|
|Private Supabase Storage|Integrated project access and policy tooling|Separate storage rules, short grants, avoid public buckets, budget egress|Medium, potentially higher transfer cost|
|Keep originals offline|Preserves recovery evidence|No hosted reader. Maintain encrypted independent copies and verify hashes|Low delivery effort, backup expense remains|

Recommendation for owner review is a small rights-cleared private object-storage pilot with verified original hashes, explicit per-object mappings and withdrawal test. No migration performed.

## 15. Cloudflare deployment

**VERIFIED LIVE** — [production site](https://neverlost-japan.rttthushan2.workers.dev) and [v1 health](https://neverlost-japan.rttthushan2.workers.dev/api/v1/health) returned 200. Service reports neverlost-api, production, supabase. Root HTML, /assets/index-C4poSdgQ.js, /assets/index-Dl1DhKK2.css, /sw.js and /manifest.webmanifest matched local apps/web-vite/dist responses exactly after HTTP decoding. Each returned public, max-age=0, must-revalidate. Sample API responses were no-store. No evidence ties the existing dist to a particular Git SHA.

**VERIFIED CONFIGURATION** — apps/api/wrangler.jsonc:2–44 uses neverlost-japan, src/index.ts, nodejs_compat, compatibility 2026-12-10, ASSETS ../web-vite/dist, SPA missing-path fallback and Worker first for /api/*. API_RATE_LIMIT is 120 per 60 seconds keyed on IP. Production sets Supabase, Asia/Tokyo reporting, metadata override false and empty CORS_ORIGINS. Local environment is neverlost-japan-local with synthetic auth. Observability enabled, invocation logs and traces disabled. No external alert service established.

Names only, from A/lib/env.ts:3–32 and web build configuration. Required Supabase inputs are SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. Media inputs include MEDIA_DELIVERY_ENABLED, MEDIA_CAPABILITY_SECRET, MEDIA_PILOT_RESOURCE_CODES, MEDIA_PILOT_ACCOUNT_EMAILS, GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL, GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY and PDF_STORAGE_PROVIDER. GOOGLE_DRIVE_ACCESS_TOKEN and GOOGLE_DRIVE_ALLOW_STATIC_TOKEN are nonproduction paths. VITE_API_URL, VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are browser configuration. Actual secret inventory and values were not retrieved from Cloudflare.

.github/workflows/deploy.yml:1–25 defines manual dispatch after reusable CI with production environment and serialized deployment. Local workflow presence does not establish hosted enforcement. **HISTORICAL REPORT ONLY** — LIVE_MEDIA_PILOT_FINAL_REPORT.md:35–50 records cbfac76b-3389-4896-a77d-6c939abe26b0 and earlier 783fa56b-07dd-487d-a901-7bb91ac1a85c. Current revision and traffic split **BLOCKED**. Confirm version history, compatible RPCs, bindings and asset versions before selecting rollback. A Worker rollback does not revert data, secrets or browser caches.

## 16. Defensive security review

Severities describe potential impact and likelihood under intended operation. No exploitation, token manipulation, production fuzzing or authorization changes. No confirmed Critical issue. Evidence for deployed behavior is narrower than implementation evidence.

|ID|Severity|Component and evidence|Potential impact|Recommended control|Verification|
|---|---|---|---|---|---|
|S01|High|Release integrity, M/005:4–19 and M/006:4–34 absent from remote migration tree, §5|A clean release can omit private lookup, permissions or recording support|Preserve workspace, reconcile branch and verify clean release against hosted schema|VERIFIED LIVE|
|S02|High|Revocation, M/002:156–168 removes eligibility without changing approved status|An operator may expect immediate loss of access|Distinguish eligibility and revocation in admin UI, require explicit status action and regression test|VERIFIED SOURCE CODE|
|S03|Medium|Bearer URL handling, A/routes/v1.ts:204–238,278–297, W/lib/api.ts:130–140|A copied capability can be reused within 120 seconds while owner remains approved. Query strings may reach logs|Redact queries in telemetry, avoid URL persistence, evaluate session-bound delivery and logout revocation|VERIFIED SOURCE CODE|
|S04|Medium|HTML response lacks CSP, frame and referrer policy headers. A/index.ts:10–18 delegates static assets, middleware/security.ts:44–51 covers API|Weaker containment of script injection or framing with persistent browser sessions|Test a restrictive CSP including PDF worker, restrict framing and referrers, review third-party scripts|VERIFIED LIVE|
|S05|Low|CORS fallback, A/app.ts:19–36 and wrangler.jsonc:25–31|Empty production string falls through to localhost origins. No automatic bearer sharing established|Handle empty list explicitly and test same-origin-only deployment|VERIFIED SOURCE CODE|
|S06|Medium|W/components/MediaAccess.tsx:36–46 silently ignores renewal rejection|Expired media stalls without actionable recovery and may interrupt access checks|Surface expiry, clear stale source, use bounded recovery for transient errors only|VERIFIED SOURCE CODE|
|S07|Medium|A/routes/v1.ts:215, A/media/providers.ts:239 and M/006:20–32|Watch renewal can create extra video opens and audit rows, distorting statistics and retention|Separate starts from renewals and define event retention|VERIFIED SOURCE CODE|
|S08|Medium|Hosted privileges, M/002:13–23,244 onward and M/005:4–19|Unverified ACL drift could expose private data through privileged RPCs|DBA review effective client grants, RLS and function owners. Keep service credentials server-side|PARTIALLY VERIFIED|
|S09|Medium|A/middleware/security.ts:53–65, A/routes/catalogue-context.ts:13–22|Shared-IP students can hit one limit, repeated catalogue scans amplify backend work|Measure 429s, bound queries and design account-aware limits retaining abuse protection|VERIFIED SOURCE CODE|
|S10|Low|A/routes/v1.ts:432 and W/lib/api.ts:100–110 use eligibility email in path|Request metadata can contain personal identifiers|Redact paths or use opaque record keys, constrain retention|VERIFIED SOURCE CODE|
|S11|Informational|package-lock.json:6085 Hono 4.13.24, A/index.ts:6–20 Worker entry|Advisory matches target AWS Lambda adapters. No Lambda execution path identified|Track upstream and run full dependency review in isolated CI|PARTIALLY VERIFIED|
|S12|Medium|apps/api/tests/postgres.test.ts:27–28 stops at 005, M/006:4 changes the same RPC|Database regression can pass without covering deployed PDF recording semantics|Test complete ordered migration set and both grant outcomes|VERIFIED SOURCE CODE|

Additional controls and boundaries:

- A/lib/env.ts:37–63 rejects synthetic identity and unpublished metadata overrides in production and enforces separate keys. A/services/auth.ts:83–105 and M/002:129–178 restrict privilege changes. Public detail uses published filtering (A/routes/v1.ts:118–131). ID, code, operation, user and download checks protect direct requests. Client role claims are not authority. No authenticated bypass test conducted.
- Signed HMAC-SHA-256 capabilities expire on server time. Streaming and reading necessarily deliver usable bytes. Attachment controls cannot prevent copying bytes already delivered. Private references are accessed through a separate RPC and excluded from the normal projection. Source and selected responses do not establish complete leak absence.
- Authenticated client requests validate API origin/path and use explicit authorization, reducing conventional cookie CSRF. GET accounting and replay risks remain. Structured RPC parameters and escaped LIKE terms in M/002:61–86 reduce SQL injection risk. No arbitrary SQL execution demonstrated. No exhaustive XSS review of all legacy templates or dependency internals.
- Error logs are limited in app code. Review provider-side logging independently. PWA configuration excludes API runtime caching, actual installed caches remain NOT VERIFIED. No full secret-history scan or service key rotation check. Keep ignored environment files, generated source maps and recovery data out of release commits.
- **PARTIALLY VERIFIED** — read-only GitHub Advisory Database GET by exact npm version returned [Hono advisory](https://github.com/advisories/GHSA-fchq-xxfc-3c5m) and [duplicate](https://github.com/advisories/GHSA-wh4w-qw73-cw25). No matches returned for locked React, react-router-dom, pdfjs-dist, Supabase JS, Vite, Vitest, postgres or Zod. A point lookup is incomplete for transitive, dev and optional dependencies. Historical zero production findings do not certify this lockfile.

## 17. Tests and quality

**102 static test declarations. Three executed, three passed, zero failed, zero runner-skipped, 99 deliberately not run.** Counts exclude helper files, browser project repetitions, standalone operational scripts and generated dependencies. Source case index in §26.

|Suite|Count|Coverage and execution boundary|
|---|---:|---|
|apps/api/tests/api.test.ts|20|Normalization, compatibility routes, catalogue, status, admin, fixtures, synthetic isolation|
|foundation.test.ts|8|Identity, permissions, validation, rate, native watch|
|postgres.test.ts|3|PGlite profiles, audit, RLS, catalogue, recording through 005|
|media-drive.test.ts|7|Provider, pilot, expiry, range, renewal and denial|
|media-pdf.test.ts|4|Reader, ranges, download, expiry and renewal|
|drive-auth.test.ts|2|Token cache, renewal and production fallback rejection|
|apps/web-vite/e2e/flows.spec.ts|18|Role journeys, playback, PDFs, search, mobile, PWA and administration|
|00-visual.spec.ts|2|Viewport matrix and opt-in captures|
|tools/content-manager/drive-rename|34|29 rename, 4 pilot refresh and 1 workflow test. Fixture and operational dependencies excluded|
|tools/content-manager/media-integration|4|Three pure checks passed. Status case writes temporary JSON and was excluded|

**VERIFIED AUTOMATED TEST** — Python -B unittest selected deterministic checksum order, apply approval default and dry-run default under test_media_integration.MediaIntegrationTests. Output “Ran 3 tests in 0.002s”, OK. No apply operation. Vitest run can create Vite config/cache files. Playwright starts local servers, writes results/traces and optionally screenshots. npm builds, verification scripts, database import/restore, deployment smoke and load workflows excluded by the one-file constraint. No independent API pass count. Historical 44 passes match the 44 declarations only.

Needed coverage includes 006 recording, effective hosted ACLs, real Google callback and revocation matrix, long playback across multiple renewals, interrupted networks, production multipage Japanese PDFs, native devices, service-worker upgrades, accessibility and restoration. Playwright config enables Chromium by default with optional Firefox/WebKit. Multiple browser executions are not additional unique cases.

## 18. Performance and cost

**Observed** — existing dist raw sizes are 423,707 B main JS, 44,765 B CSS, 229,706 B additional dist chunk, 453,946 B PDF viewer and 1,271,915 B PDF worker. Main JS and CSS match live files. These are uncompressed sizes, not load times. Lazy viewer and excluded worker defer substantial mobile transfer. No account telemetry, bill, bandwidth sample or measured concurrency obtained.

**Assumptions for planning only** — one 30-minute session per active user, 2 Mbit/s average video (450 decimal MB), 20 public API calls, 20 watch grants including 19 renewals at 90 s, 60 byte requests reaching Drive, no PDFs or downloads. Assume one Worker invocation per app request. Estimate 20 catalogue calls + 20 × 4 DB calls (profile, catalogue, mapping, recording) + 60 × 3 (account, catalogue, mapping) = 280 DB calls per student. Add 20 Auth validations. Assume 2 KB outbound per DB response, 30 identical days. Range count includes source replacement and seeks by assumption. Actual byte refetch, retries, bot traffic, Auth egress and PDFs may increase costs.

|Daily students|Worker/day|Drive GET/day|DB calls/day|Auth/day|Media GB/day|DB response GB/month|Concurrent at 10%|
|---:|---:|---:|---:|---:|---:|---:|---:|
|10|1,000|600|2,800|200|4.5|0.168|1|
|50|5,000|3,000|14,000|1,000|22.5|0.84|5|
|150|15,000|9,000|42,000|3,000|67.5|2.52|15|
|500|50,000|30,000|140,000|10,000|225|8.4|50|
|1,000|100,000|60,000|280,000|20,000|450|16.8|100|

At 150 DAU this is about 2.025 TB monthly media traffic, 30 Mbit/s at 15 simultaneous viewers and potentially 3,000 video-open rows daily plus audit writes. Supabase normally serves metadata, not these video bytes. At 10 KB per DB response the estimate rises to 12.6 GB/month. At 120 ranges the same cohort produces 24,000 Worker calls/day. Synchronized renewals, shared IPs and Drive throttling matter more than daily averages.

**Published provider references, not verified account entitlements** — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) lists 100,000 daily Free requests. The 1,000-user scenario consumes that entire allowance before overhead. [Supabase pricing](https://supabase.com/pricing) lists 500 MB database and 5 GB egress on Free. Check actual plan, event growth and shared usage. [Drive quotas](https://developers.google.com/workspace/drive/api/guides/quotas) directs projects to Cloud Console for applicable limits. No project-specific rate, service-account quota, distribution allowance or billing tier established. Do not apply MCP limits to Drive v3 media. [R2 pricing](https://developers.cloudflare.com/r2/pricing/) lists 10 GB-month Standard included. At $0.015/GB-month as an illustrative rate, 10.845 GB costs about $0.16 gross monthly before allowance, operations, rounding and rate changes. Confirm current prices before approval.

Prioritize measuring DB response bytes, RPC latency, 429s, token exchange, renewal failures, range amplification and first frame on mobile. Reduce repeated count/sort and 500-row pagination, bound audit retention and cache only explicitly public data with withdrawal invalidation. No capacity commitment or production load test.

## 19. Production readiness assessment

Scores are conservative engineering judgments on evidence, not test percentages. 0 = unavailable for intended use, 25 = prototype, 50 = implemented with major verification gaps, 75 = substantial integrated evidence, 100 = demonstrated production operation and recovery. UNKNOWN where the evidence cannot support an operational score.

|Area|Score /100|Basis and principal gap|
|---|---:|---|
|Frontend|70|Live shell and route implementation, no current full journey (§8)|
|Backend|65|Live health and API, missing clean release provenance (§9)|
|Database|60|Hosted metadata matches local catalogue, effective DDL unknown (§10)|
|Authentication|55|Google enabled and PKCE present, callback not rerun (§11)|
|Authorization|55|Layered guards, guest 401, missing real role and revocation matrix|
|Admin management|50|UI, SQL audit and actor checks present, mutations unverified|
|Video delivery|35|Historical pilot 206, no current educational object delivery proof|
|PDF delivery|25|Pilot mapping, reader and range code, no demonstrated educational backend|
|Content availability|0|0 of 2,664 educational rows published|
|Distribution rights|0|0 educational rows approved in system. Actual ownership UNKNOWN|
|Security|50|Multiple safeguards, S01–S12 and incomplete hosted verification|
|Testing|45|102 declarations, historical runs, 006 gap and limited current execution|
|Mobile experience|45|Responsive code and viewport cases, physical devices unknown|
|Performance|UNKNOWN|No representative production timing or usage|
|Cost management|UNKNOWN|No plan, billing alerts or actual project quotas verified|
|Monitoring|30|Request IDs and error logging, no evidenced effective alerting|
|Backups|UNKNOWN|Script and recovery material do not establish current protected backups|
|Disaster recovery|UNKNOWN|No current native restore or timed recovery evidence|
|Privacy and legal documentation|UNKNOWN|No dedicated active privacy/terms route identified. External documents unknown|
|Deployment and rollback|40|Serving site and local workflow, revision and rollback compatibility uncertain|

**Technical foundation:** substantial integrated source. **Internal testing:** suitable for controlled synthetic review with release preservation first. **Private beta:** hold educational rollout until rights, working media, recovery and identity matrix pass. **Public production:** no-go. Do not average scores across blocking gates.

## 20. Completed work

|Implemented capability|Evidence|
|---|---|
|Single-origin shell and API available|VERIFIED LIVE §15, public pages and health|
|Stable educational catalogue imported|VERIFIED LIVE §12, all 2,664 local identity pairs matched|
|Two pilot records and lookup mappings|VERIFIED LIVE §13, metadata only|
|Google provider enabled|VERIFIED LIVE settings, PKCE client VERIFIED SOURCE CODE|
|Role and rights enforcement, admin and audit implementation|VERIFIED SOURCE CODE §§9–11|
|Range proxy, token cache, renewal, reader and PWA|VERIFIED SOURCE CODE §§8,13–14|
|Content tooling safeguards tested in isolation|VERIFIED AUTOMATED TEST §17, three selected assertions|

## 21. Incomplete or unverified work

- **BLOCKED** — reproducible release from current remote, exact deployed revision and full database definition comparison.
- **NOT VERIFIED** — active service account access to the educational library, migration of original PDFs, current rights documents, seven review resolutions, ownership of missing source locations.
- **PARTIALLY VERIFIED** — Google sign-in, role lifecycle, admin mutations, playback, renewal, mobile and PDF behavior. Historical pilot success covers a narrow sample.
- **NOT VERIFIED** — monitoring and billing thresholds, recoverability, legal notices, current full-suite results and account-specific limits.
- **VERIFIED SOURCE CODE** — renewal error suppression, repeated video-open accounting and mismatch between eligibility removal and status revocation need explicit decisions.

## 22. Optional future features

**NOT IMPLEMENTED** in the inspected active workflows or **NOT VERIFIED** outside them. These are not launch gates.

|Group|Candidate features|Prerequisites|
|---|---|---|
|Personal learning|Expanded student dashboard, continue watching, recently watched, lesson completion and course progress|Consent, account-scoped storage, deletion and synchronization semantics|
|Organization|Bookmarks and favorites|Stable codes, private per-user lists and withdrawn-item behavior|
|Practice|Vocabulary flashcards and JLPT practice exams|Licensed questions, answer review and scoring|
|Communication|Announcements and improved analytics|Audience policy, accurate session metrics and minimization|
|AI assistance|Japanese learning tutor and explanations|Content-use permissions, privacy review, budget and quality evaluation|

## 23. Prioritized development roadmap

Proposed work only. S = localized, M = several modules or operational checks, L = cross-system effort. Independent tasks may proceed together after owner authorization. File references are proposed scope.

|Task ID|Priority|Task|Current status|Evidence|Dependencies|Affected files|Estimated complexity|Acceptance criteria|
|---|---|---|---|---|---|---|---|---|
|R1|P0|Securely preserve and reconcile source|Diverged and dirty|§5, S01|Independent|Root, .github, apps, scripts|L|Owner-reviewed branch builds from clean checkout, includes required source and excludes secrets, private data and generated artifacts|
|R2|P0|Establish release and DB provenance|Partial|§10, §15|Independent read access|M, wrangler.jsonc, operations docs|M|Version, asset manifest, RPC bodies including 006, client grants and rollback target recorded|
|R3|P0|Clear rights and review library|Blocked|§12|Independent owner review|Restricted rights ledger, content-manager|L|Every proposed release item has documented streaming and separate download decisions. Seven flagged rows resolved or quarantined|
|R4|P0|Prove access and revocation|Partial|§11, S02–03|R1,R2|A/services/auth.ts, A/routes/v1.ts, M/002, AdminDashboardPage|L|Staging matrix covers all roles, eligibility removal, explicit ban, stale grants, withdrawal, admin escalation and attachment denial|
|R5|P0|Prove release recovery and privacy controls|Unknown|§19|R1,R2, owner retention policy|scripts/backup, docs/production-readiness, W/App.tsx|L|Independent backup restored in isolation, recovery targets met, rollback rehearsed, notices and deletion procedure approved|
|R6|P1|Validate Drive delivery|Mapped only|§13|R2,R3,R4|A/media/drive-*, tools/content-manager/media-integration|L|Approved release subset reconciled to readable private objects, 206 seeks and sustained renewal pass, rest remain closed|
|R7|P1|Establish PDF storage|Unverified|§14|R2,R3,R4, storage choice|A/media/providers.ts, pdf-delivery.ts, W/components/PdfViewer.tsx|L|Original hashes reconciled, each intended object has private mapping, multipage mobile read, range, withdrawal and download checks pass|
|R8|P1|Strengthen release gates|Partial|S11–12, §17|R1,R2|.github/workflows, apps/api/tests, web-vite/e2e|M|Clean CI runs all migrations and applicable suites, dependency review and secret checks recorded|
|R9|P1|Harden sessions and browser policy|Partial|S03–06,S10|R1|A/app.ts, W/components/MediaAccess.tsx, static headers, admin client|M|No sensitive URL logs, same-origin policy verified, CSP permits reader, interrupted renewal recovers or denies clearly|
|R10|P1|Instrument cost and reliability|Unknown|§18, S07,S09|R2, owner budget|wrangler.jsonc, A/middleware, M/006, operations docs|M|Per-session opens, DB bytes, 429s, provider latency and spending alerts verified without PII|
|R11|P2|Improve catalogue and mobile QA|Partial|§8, §12|R6,R7|W/pages, components, styles, catalogue tooling|M|Keyboard and device matrix passes, filenames correct, classification and order reviewed|
|R12|P2|Optimize measured bottlenecks|Unmeasured|§18|R10|A/routes/catalogue-context.ts, M/002–003, W/lib|M|Representative isolated measurements meet agreed latency and traffic budgets without private caching|
|R13|P3|Plan optional learning features|Absent or partial|§22|Owner priorities and privacy design|W/pages, A/routes, future migrations|L|One scoped feature at a time with user isolation, deletion and acceptance tests|

Safest sequence starts R1–R3 independently, followed by isolated validation R4, R5 and R8, with R9 and R10 alongside. Validate R6 and R7 independently on approved subsets. Review the evidence before changing pilot restrictions or increasing enrollment. Accessibility failures and measured availability regressions should be promoted to release gates when found.

## 24. Owner decisions

1. Identify canonical source lineage, production Cloudflare and Supabase targets, release approvers and recovery owner.
2. Establish evidence of teaching, streaming and download rights by resource and target territory. Decide which levels and reviewed subset are in scope.
3. Choose storage, account ownership, service-account access boundaries, original PDF location and spending ceiling.
4. Specify whether eligibility removal must revoke immediately, who may administer access and which test identities are authorized.
5. Set retention, privacy notice, support contact, acceptable downtime and data loss, monitoring thresholds and rollback authority.

## 25. Recommended immediate next steps

1. Preserve the dirty workspace and compare it to the remote, deployed assets and actual database definitions in an authorized isolated environment.
2. Create a rights-cleared release manifest and reconcile a small sample of private videos and original multipage PDFs against it.
3. Run staging role, renewal, withdrawal and recovery checks with complete 001–006 coverage. Require documented results before expanding access.

## 26. Evidence references

### Historical reconciliation

Each prior result below is **HISTORICAL REPORT ONLY** unless separately confirmed above. Sources are root files.

|Report|Recorded milestone|Current interpretation|
|---|---|---|
|MASTER_BACKEND_MIGRATION_REPORT.md:20,48–50|Hono migration and 20 tests|Hono remains active. Additional SQL and media work now present locally|
|NEVER_LOST_JAPAN_V1_FINAL_REPORT.md:47 and blockers|20-test preview baseline|Permanent site now answers. Preview limits do not describe the pilot|
|CODEX_BACKEND_COMPLETION_REPORT.md:20–24|29 checks and two-migration PGlite import|Six migrations now present. PGlite test lists five|
|CODEX_FRONTEND_COMPLETION_REPORT.md:26–29|16 browser passes, third migration, dependency review|20 browser declarations now. Earlier dependency results are time-limited|
|NEVER_LOST_JAPAN_V1_MORNING_HANDOVER.md:7–39 and test section|Local release gates, 31 API tests, hosted blockers|Some hosted blockers superseded by current HTTP and Supabase reads. Rights remain unresolved|
|NEVER_LOST_JAPAN_LIVE_V1_REPORT.md §§3–7,116–136|Four migrations, imported unpublished catalogue, 31 API tests, hosted smoke|Educational rows still closed. Two extra pilots now visible, private lookup works|
|MEDIA_INTEGRATION_REPORT.md:36,77–79|Mappings, 36 API tests and four Python checks|Snapshot counts agree. Mapping does not prove a live connection|
|PERMANENT_MEDIA_AUTH_REPORT.md:49–57|44 API tests, 19 browser passes, one skipped, search rerun|Service-account logic present. Current runtime credentials and full test results unverified|
|LIVE_MEDIA_PILOT_FINAL_REPORT.md:27–50,54–116|Reported version, 44 passes, administrator video and one-page PDF, incomplete negative role tests|Pilot codes and publication confirmed. No replay of protected operations. Fullscreen and multipage live evidence insufficient|

docs/production-readiness/PROGRESS.md describes older local-only blockers and loopback tests. DATABASE_RECOVERY.md, OPERATIONS.md, PDF_STORAGE_DECISION.md and scripts/backup/Backup-Application.ps1 are planning or procedure evidence. None proves a current successful restore. Recovery evidence used NeverLost_Recovery/LV02D_UNIFIED_RESOURCE_CATALOGUE/unified_resource_catalogue.private.json and LV02B8_DRIVE_RENAME/drive_inventory.private.json (observed 10 December 2026 12:54 UTC). The local media-integration inventory records zero Drive calls for its mapping count.

### Sanitized observation log

UTC 17:55–18:05 on 23 December 2026. Commands were read-only except creation of this report. Parameters containing credentials omitted.

|Operation|Result|
|---|---|
|Get-Location, git --no-optional-locks status -sb, git log, git remote -v, git rev-parse upstream|§5, tracking ahead one|
|git ls-remote origin and GitHub compare/tree GET|Remote 703de269, divergent history, only 001 and original API test file in remote paths checked|
|GET /api/health and /api/v1/health|200, 2,666 total and v1 published 2|
|GET /api/v1/resources and /api/v1/pdfs with pageSize=1|200, totals 2 and 1|
|GET /api/v1/resources/{pilot code} twice|200 for each distinct pilot|
|GET /api/v1/me and /api/v1/admin/statistics without session|401 each|
|GET site and four static artifacts|200, five byte matches including HTML|
|Supabase GET /auth/v1/settings and /rest/v1/|200, Google enabled, eight public tables, thirteen RPC paths|
|Stable catalogue and two private lookup GETs|2,666 rows, two reference shapes verified, no private identifiers included|
|Node in-memory identity join and file metadata aggregation|2,664 educational pairs matched. §12 totals|
|rg source declaration enumeration, Python -B selected unittest|102 declarations, three passed|

<details>
<summary>Expanded pre-audit Git status, paths only</summary>

```text
 M .github/workflows/ci.yml
 M .gitignore
 M apps/api/.env.example
 M apps/api/fixtures/published_mocks.json
 M apps/api/package.json
 M apps/api/scripts/generate-fixtures.mjs
 M apps/api/scripts/import-catalogue.mjs
 M apps/api/src/app.ts
 M apps/api/src/bootstrap.ts
 M apps/api/src/lib/env.ts
 M apps/api/src/lib/errors.ts
 M apps/api/src/media/providers.ts
 M apps/api/src/middleware/security.ts
 M apps/api/src/repositories/memory-store.ts
 M apps/api/src/routes/legacy.ts
 M apps/api/src/routes/v1.ts
 M apps/api/src/schemas/common.ts
 M apps/api/src/services/admin.ts
 M apps/api/src/services/auth.ts
 M apps/api/src/services/catalogue.ts
 M apps/api/src/types/index.ts
 M apps/api/wrangler.jsonc
 M apps/web-vite/.env.example
 M apps/web-vite/index.html
 M apps/web-vite/package.json
 D apps/web-vite/public/manifest.json
 M apps/web-vite/src/App.tsx
 M apps/web-vite/src/components/BottomNav.tsx
 M apps/web-vite/src/components/CategorySection.tsx
 M apps/web-vite/src/components/Header.tsx
 M apps/web-vite/src/components/HeroSection.tsx
 M apps/web-vite/src/components/PopularTopics.tsx
 M apps/web-vite/src/components/SearchBar.tsx
 M apps/web-vite/src/components/TrendingVideos.tsx
 D apps/web-vite/src/components/japanese/ContinueLearning.tsx
 D apps/web-vite/src/components/japanese/FilterChips.tsx
 M apps/web-vite/src/components/japanese/JapaneseHero.tsx
 M apps/web-vite/src/components/japanese/SearchBar.tsx
 M apps/web-vite/src/components/japanese/TeacherCard.tsx
 M apps/web-vite/src/components/japanese/jlpt-n1/BottomNav.tsx
 M apps/web-vite/src/components/japanese/jlpt-n1/CourseHero.tsx
 D apps/web-vite/src/components/japanese/jlpt-n1/LessonCard.tsx
 M apps/web-vite/src/components/japanese/jlpt-n1/LessonFilter.tsx
 M apps/web-vite/src/components/japanese/jlpt-n1/SearchBar.tsx
 M apps/web-vite/src/components/japanese/jlpt-n1/chapter/BottomNav.tsx
 D apps/web-vite/src/components/japanese/jlpt-n1/chapter/ChapterAccordion.tsx
 D apps/web-vite/src/components/japanese/jlpt-n1/chapter/CourseHeroCard.tsx
 M apps/web-vite/src/components/japanese/jlpt-n1/chapter/LessonVideoCard.tsx
 M apps/web-vite/src/components/japanese/jlpt-n3/ChapterAccordion.tsx
 M apps/web-vite/src/components/japanese/jlpt-n3/CourseHero.tsx
 M apps/web-vite/src/components/japanese/jlpt-n3/CourseHeroCard.tsx
 M apps/web-vite/src/components/japanese/jlpt-n3/LessonCard.tsx
 M apps/web-vite/src/components/japanese/jlpt-n3/LessonPlayer.tsx
 M apps/web-vite/src/components/japanese/nihongo-mori/CourseCard.tsx
 M apps/web-vite/src/components/japanese/nihongo-mori/CreatorHeroCard.tsx
 D apps/web-vite/src/components/japanese/nihongo-mori/FilterChips.tsx
 M apps/web-vite/src/components/japanese/nihongo-mori/SearchBar.tsx
 M apps/web-vite/src/components/video/VideoJsPlayer.tsx
 M apps/web-vite/src/lib/api.ts
 M apps/web-vite/src/lib/auth.ts
 M apps/web-vite/src/main.tsx
 M apps/web-vite/src/pages/AdminDashboardPage.tsx
 M apps/web-vite/src/pages/DashboardPage.tsx
 M apps/web-vite/src/pages/JapanesePage.tsx
 M apps/web-vite/src/pages/JlptN1Page.tsx
 M apps/web-vite/src/pages/JlptN2Page.tsx
 M apps/web-vite/src/pages/JlptN3Page.tsx
 M apps/web-vite/src/pages/LoginPage.tsx
 M apps/web-vite/src/pages/NihongoMoriPage.tsx
 M apps/web-vite/src/pages/PdfLibraryPage.tsx
 D apps/web-vite/src/pages/RegisterPage.tsx
 M apps/web-vite/src/pages/SearchPage.tsx
 M apps/web-vite/src/styles/globals.css
 M apps/web-vite/vite.config.ts
 M docs/architecture/V1_ARCHITECTURE.md
 M package-lock.json
 M package.json
?? .github/workflows/deploy.yml
?? CODEX_BACKEND_COMPLETION_REPORT.md
?? CODEX_FRONTEND_COMPLETION_REPORT.md
?? LIVE_MEDIA_PILOT_FINAL_REPORT.md
?? MEDIA_INTEGRATION_REPORT.md
?? NEVER_LOST_JAPAN_LIVE_V1_REPORT.md
?? NEVER_LOST_JAPAN_V1_MORNING_HANDOVER.md
?? PERMANENT_MEDIA_AUTH_REPORT.md
?? apps/api/dist-local/README.md
?? apps/api/dist-local/index.js
?? apps/api/dist-local/index.js.map
?? apps/api/migrations/002_backend_foundation.sql
?? apps/api/migrations/003_frontend_queries.sql
?? apps/api/migrations/004_download_permission.sql
?? apps/api/migrations/005_private_storage_lookup.sql
?? apps/api/migrations/006_pdf_media_recording.sql
?? apps/api/scripts/load-local.ts
?? apps/api/scripts/verify-catalogue.mjs
?? apps/api/scripts/verify-deploy.mjs
?? apps/api/scripts/verify-release.mjs
?? apps/api/src/media/drive-auth.ts
?? apps/api/src/media/drive-capability.ts
?? apps/api/src/media/drive-delivery.ts
?? apps/api/src/media/pdf-delivery.ts
?? apps/api/src/media/pilot-access.ts
?? apps/api/src/media/private-storage.ts
?? apps/api/src/media/synthetic-content.ts
?? apps/api/src/media/synthetic-video.ts
?? apps/api/src/media/synthetic-watch-video.ts
?? apps/api/src/media/synthetic-watch.ts
?? apps/api/src/repositories/local-demo-resources.ts
?? apps/api/src/repositories/supabase.ts
?? apps/api/src/routes/catalogue-context.ts
?? apps/api/tests/drive-auth.test.ts
?? apps/api/tests/foundation.test.ts
?? apps/api/tests/media-drive.test.ts
?? apps/api/tests/media-pdf.test.ts
?? apps/api/tests/postgres.test.ts
?? apps/web-vite/e2e/00-visual.spec.ts
?? apps/web-vite/e2e/backend.ts
?? apps/web-vite/e2e/flows.spec.ts
?? apps/web-vite/e2e/synthetic-pdf.ts
?? apps/web-vite/playwright.config.ts
?? apps/web-vite/public/icons/icon-192.png
?? apps/web-vite/public/icons/icon-512.png
?? apps/web-vite/public/icons/maskable-512.png
?? apps/web-vite/public/images/hero-desktop.webp
?? apps/web-vite/public/images/hero-mobile.webp
?? apps/web-vite/src/components/MediaAccess.tsx
?? apps/web-vite/src/components/PageFrame.tsx
?? apps/web-vite/src/components/PdfViewer.tsx
?? apps/web-vite/src/components/ResourceBrowser.tsx
?? apps/web-vite/src/lib/session.tsx
?? apps/web-vite/src/lib/useLoad.ts
?? apps/web-vite/src/pages/ReaderPage.tsx
?? apps/web-vite/src/pages/ResourcePage.tsx
?? "docs/design-reference/ChatGPT Image Jun 15, 2026, 11_30_18 PM.png"
?? "docs/design-reference/ChatGPT Image Jun 17, 2026, 01_14_44 AM.png"
?? "docs/design-reference/ChatGPT Image Jun 17, 2026, 01_49_00 AM.png"
?? "docs/design-reference/ChatGPT Image Jun 17, 2026, 02_09_50 AM.png"
?? "docs/design-reference/ChatGPT Image Jun 17, 2026, 02_38_00 AM.png"
?? "docs/design-reference/ChatGPT Image May 6, 2026, 01_59_26 AM.png"
?? "docs/design-reference/ChatGPT Image May 8, 2026, 12_45_58 PM.png"
?? docs/frontend-verification/01-home-desktop.png
?? docs/frontend-verification/02-home-mobile.png
?? docs/frontend-verification/03-jlpt-course-list.png
?? docs/frontend-verification/04-lesson-listing.png
?? docs/frontend-verification/05-pdf-library.png
?? docs/frontend-verification/06-search-results.png
?? docs/frontend-verification/07-video-player.png
?? docs/frontend-verification/08-pdf-reader.png
?? docs/frontend-verification/09-login.png
?? docs/frontend-verification/10-account-status.png
?? docs/frontend-verification/11-admin-dashboard.png
?? docs/frontend-verification/12-user-management.png
?? docs/frontend-verification/13-resource-management.png
?? docs/frontend-verification/performance.json
?? docs/production-readiness/DATABASE_RECOVERY.md
?? docs/production-readiness/OPERATIONS.md
?? docs/production-readiness/PDF_STORAGE_DECISION.md
?? docs/production-readiness/PROGRESS.md
?? scripts/backup/Backup-Application.ps1
?? scripts/v1.ps1
?? supabase/.temp/cli-latest
?? tools/content-manager/media-integration/README.md
?? tools/content-manager/media-integration/generate_pilot_media.py
?? tools/content-manager/media-integration/media_integration.py
?? tools/content-manager/media-integration/pilot_ops.py
?? tools/content-manager/media-integration/prepare_capability_secret.py
?? tools/content-manager/media-integration/test_media_integration.py
```

</details>

<details>
<summary>Test declaration index by file and source line</summary>

```text
00-visual.spec.ts:34:test("required public layouts fit all six viewport widths
00-visual.spec.ts:49:test("capture and validate the requested visual states
api.test.ts:103 — allows approved users synthetic watch access
api.test.ts:112 — denies unpublished real resource access
api.test.ts:125 — forbids students from admin stats
api.test.ts:131 — allows admin statistics
api.test.ts:138 — approves pending user
api.test.ts:156 — paginates resources
api.test.ts:167 — public fixture retains 2664 resources without private refs
api.test.ts:16 — returns health
api.test.ts:177 — forbids synthetic auth in production env parse
api.test.ts:187 — returns lesson payload without private video URL for unpublished
api.test.ts:23 — serves Express-compatible JLPT level
api.test.ts:33 — preserves teaching order in course lessons
api.test.ts:45 — does not leak private storage fields
api.test.ts:56 — matches Shinkanzen Master alias to 新完全マスター
api.test.ts:64 — returns only published search results
api.test.ts:73 — requires auth for /me
api.test.ts:79 — returns profile for authenticated user
api.test.ts:86 — blocks banned users from media access
api.test.ts:95 — blocks pending users from media access
api.test.ts:9 — normalizes full-width and case
drive-auth.test.ts:34 — caches tokens, refreshes before expiry, and coalesces concurrent refreshes
drive-auth.test.ts:61 — sanitizes revoked credentials and does not use a static token in production
flows.spec.ts:102:test("authorized PDF renders, changes page, zooms and downloads
flows.spec.ts:119:test("single-page Japanese PDF signals slow loading, renders its glyph and enters fullscreen
flows.spec.ts:145:test("larger synthetic PDF jumps to the last page using one bounded canvas
flows.spec.ts:14:test("guest browses N1, N2 and N3 and lessons follow teaching order
flows.spec.ts:162:test("ordinary users cannot open admin and logout clears protected state
flows.spec.ts:174:test("admin searches, approves, bans and unbans a user and sees the audit
flows.spec.ts:189:test("admin manages eligibility and synthetic publication
flows.spec.ts:207:test("mobile menu and missing route
flows.spec.ts:217:test("production has an installable manifest and offline shell without cached API responses
flows.spec.ts:253 — damaged PDF presents a reader error while preserving navigation
flows.spec.ts:261 — expired PDF authorization returns the learner to sign-in without opening a reader
flows.spec.ts:269 — search prevents stale responses and reports rate limits
flows.spec.ts:28:test("Japanese titles, English aliases, course filters and PDF pagination
flows.spec.ts:51:test("guest cannot get an authorized video capability
flows.spec.ts:58:test("pending user sees the approval state and cannot read
flows.spec.ts:65:test("banned user sees the ban state and cannot watch
flows.spec.ts:72:test("authorized video plays and previous and next follow teaching order
flows.spec.ts:92:test("approved learner can download only the explicitly permitted lesson
foundation.test.ts:126 — authorizes native synthetic watch ranges with a scoped, expiring grant
foundation.test.ts:150 — rate limits requests before authentication
foundation.test.ts:53 — ignores synthetic claims and rejects downstream-expired JWTs before accessing the repository
foundation.test.ts:61 — requires a confirmed Google identity
foundation.test.ts:67 — ignores role metadata and enforces fresh persistent status
foundation.test.ts:81 — rejects invalid pagination, media operations, and malformed JSON
foundation.test.ts:88 — protects direct synthetic media and denies disallowed browser origins
foundation.test.ts:98 — requires explicit video download permission for both grants and synthetic bytes
media-drive.test.ts:106 — denies pending, banned, expired, mismatched, and download-restricted access
media-drive.test.ts:132 — allows an explicitly permitted download and maps provider failures without leaking IDs
media-drive.test.ts:153 — renews a watch capability so playback can continue past 120 seconds
media-drive.test.ts:178 — denies guests, tampered grants, and approved accounts outside the pilot allowlist
media-drive.test.ts:199 — denies unpublished Drive resources before capability issuance
media-drive.test.ts:74 — keeps Drive delivery disabled by default and never returns a file ID
media-drive.test.ts:82 — issues a short-lived capability and serves range requests for seeking
media-pdf.test.ts:102 — renews a capability so reading can continue after the original 120 second lifetime
media-pdf.test.ts:48 — keeps PDF delivery disabled by default and never returns a private path
media-pdf.test.ts:56 — reads, ranges, and downloads an authorized PDF
media-pdf.test.ts:79 — denies pending, banned, expired, and download-restricted PDF access
postgres.test.ts:39 — persists approval, ban and unban, and audits mutations
postgres.test.ts:71 — enforces RLS and protects private metadata
postgres.test.ts:85 — filters catalogue results, protects sources and records only authorized video opens
test_media_integration.py:11 — test_checksums_are_deterministic_and_order_independent
test_media_integration.py:20 — test_apply_requires_explicit_approval
test_media_integration.py:24 — test_default_command_is_dry_run
test_media_integration.py:28 — test_status_reads_saved_progress_without_writing_catalogue
test_pilot_refresh.py:40 — test_version_and_thumbnail_only
test_pilot_refresh.py:50 — test_reject_content_identity_name_or_folder_change
test_pilot_refresh.py:57 — test_reject_acl_revision_or_rename_capability_change
test_pilot_refresh.py:66 — test_reverses_earlier_rename_when_later_write_fails
test_rename.py:102 — test_duplicate
test_rename.py:107 — test_already_renamed
test_rename.py:110 — test_missing_permission
test_rename.py:114 — test_partial_sample
test_rename.py:117 — test_timeout_after_commit
test_rename.py:121 — test_rate_limit
test_rename.py:125 — test_interrupted_batch
test_rename.py:134 — test_interrupted_rollback
test_rename.py:140 — test_rollback_integrity
test_rename.py:146 — test_repeated_execution
test_rename.py:150 — test_external_change
test_rename.py:155 — test_changed_content
test_rename.py:159 — test_guard_race
test_rename.py:164 — test_rollback_unowned
test_rename.py:167 — test_rollback_external_edit
test_rename.py:172 — test_rollback_collision
test_rename.py:177 — test_hash_and_backup
test_rename.py:189 — test_get_retries
test_rename.py:196 — test_patch_shape
test_rename.py:203 — test_cli_default_dry
test_rename.py:71 — test_identity
test_rename.py:74 — test_id_across_folders
test_rename.py:78 — test_ambiguous_alias
test_rename.py:82 — test_unicode
test_rename.py:84 — test_invalid_characters
test_rename.py:88 — test_length
test_rename.py:91 — test_missing
test_rename.py:94 — test_replacement_id
test_rename.py:99 — test_wrong_parent
test_workflow.py:44 — test_operational_commands
```

</details>

## 27. Read-only compliance declaration

The sole intentional file creation was this Markdown report. No source, dependency, lockfile, secret, environment setting, recovery file, database record or schema, Drive object or permission, deployment, billing setting, Git index, ref or branch was intentionally changed. No install, build, migration, publication, account sign-in, media grant, credential refresh request to Wrangler or load test was performed. Public requests may produce ordinary provider logs, rate counts or billing telemetry. Git will list the report as an additional untracked file. No accidental project changes observed.

## 28. AI engineering handover

Start at the current workspace, not a fresh checkout of the remote alone. Local 2c3d0e8 and remote 703de26 diverge. Preserve untracked migrations 002–006, repository, media, web and test files before any integration. Do not commit private recovery data, environment files or generated bundles. Identify the deployed Worker and compare effective SQL, especially nl_record_media. The live frontend sample matches existing dist only.

The execution path is W/main.tsx → App and SessionProvider → lib/auth and api → A/index.ts → app and requestContext → routes/v1 or legacy → SupabaseRepository → server RPCs. Google identity is distinct from approval. Use explicit revocation. Protect service-role isolation. Media uses pilot restrictions, operation-specific short grants, fresh account and resource checks, private reference lookup and Drive proxy. Synthetic local mode is separate. The PDF pilot has a Drive mapping despite a local provider label.

The database contains 2,664 matched educational rows and two published pilots. No educational row is cleared, published or download-enabled. Seven need review. The original objects remain unverified. Begin with R1–R3, then staging and recovery checks. Treat 44 API passes as historical and 006 as untested by the current PostgreSQL test loader. The only current automated passes here are three pure Python checks. No launch or deployment is authorized by this report.
