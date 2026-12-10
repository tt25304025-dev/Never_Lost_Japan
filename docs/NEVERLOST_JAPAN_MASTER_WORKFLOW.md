# NeverLost Japan — Product & Engineering Master Plan
# නිෂ්පාදන සහ සංවර්ධන ප්‍රධාන සැලැස්ම

**Version:** v0.4 | **Status:** Requirements brainstorming — not approved for implementation.

**භාවිතය:** මෙය අපේ එකම Master Plan එකයි. English කොටස් AI agents සඳහාත් Sinhala පැහැදිලි කිරීම් Thushan සඳහාත් වේ. Website එකේ භාෂාව English only. මෙම ලේඛනය bilingual වීම website language requirement එක වෙනස් නොකරයි.

**Baseline:** `CURRENT_SYSTEM_MASTER_AUDIT.md` and the earlier `NEVERLOST_JAPAN_MASTER_WORKFLOW.md`. This evolving plan takes precedence for product decisions; audit evidence remains authoritative for the legacy system.

## 1. Product vision / අපේ අරමුණ

Build a mobile-first, installable Japanese learning PWA for Sri Lankan learners, with a video learning platform and a searchable PDF library. Preserve the existing visual design, change only what is necessary, and avoid additional infrastructure spending during beta.

දැනට තියෙන UI එක අපට හොඳයි. ඒකේ look and feel එක රැකගෙන mobile users සඳහා videos බලන්න, PDF කියවන්න සහ download කරන්න පුළුවන් web app එකක් හදමු. අලුත් design එකක් මුල සිට හදන්නේ නැහැ.

| Metric / ඉලක්කය | Target |
|---|---|
| Primary devices / ප්‍රධාන devices | iPhone, Android |
| Secondary devices | Desktop browsers |
| Daily active users / දෛනික users | 150 |
| Peak simultaneous video viewers | 25 |
| Usage per user per day | 1.5 hours |
| Monthly video usage if all usage is video | 6,750 hours (30 days) |
| Estimated transfer at 2 Mbps | 6.075 TB/month (decimal, excluding overhead) |
| Additional infrastructure budget | $0 target, not guaranteed |
| Website UI language | English only |
| Master plan language | English + Sinhala |

Legacy audit score: 36/100; do not expose the old system publicly. Actual usage, capacity and cost are not yet verified.

## 2. Technology stack / තාක්ෂණික තේරීම්

| Layer | Technology | Sinhala explanation |
|---|---|---|
| Frontend | React + Vite + TypeScript | පරණ React UI කොටස් නැවත භාවිත කර සරල frontend එකක් |
| Routing | React Router | Pages අතර navigation |
| UI | Tailwind CSS; shadcn/ui where needed | පරණ design එක රැකගෙන responsive UI |
| Data fetching | TanStack Query where useful | API data, caching, loading states |
| Mobile | PWA manifest + service worker | App Store නැතුව home screen එකට install කිරීම |
| Hosting | Cloudflare Workers Static Assets | Frontend සහ API සඳහා serverless hosting |
| Backend | Hono + TypeScript on Cloudflare Workers | අවශ්‍ය server-side API සහ access control |
| Database | Supabase PostgreSQL | Users, courses, PDF metadata සහ admin analytics |
| Auth | Supabase Auth + Google OAuth | Google account එකෙන් login |
| Authorization | Supabase RLS + verified identity/role checks in Hono | Approved users, bans සහ admin permissions වෙන් කිරීම |
| Video storage | Existing Google Drive | videos නැවත upload නොකර භාවිත කිරීම; capacity pending |
| Video playback | Google Drive preview embed, replaceable provider | browser එකෙන් Drive player භාවිත කිරීම |
| PDF storage | Private Cloudflare R2 bucket (selected, conditional) | PDF files සඳහා වෙනම storage එකක් |
| PDF reader | PDF.js (pdfjs-dist) | අපේ UI එක තුළ mobile-friendly PDF reader |
| PDF access | Hono authorization + short-lived signed R2 GET URLs, proposed | login වූ usersට පමණක් files ලබා දීම |
| Search | Metadata normalization + alias matching + fuzzy ranking; library TBD | English, Japanese, numbers සහ typo search |
| Tests | Vitest, Playwright, k6, real-device checks | code, browser, capacity පරීක්ෂා කිරීම |
| CI/CD | GitHub Actions + Cloudflare deployment | මුල සිට automated build, test සහ preview deployment |

The stack is selected for beta; search implementation and exact media-access design remain subject to feasibility testing. Do not activate billing, purchase services or upgrade a plan without approval.

## 3. UI and product experience / UI එක සහ features

### 3.1 Existing design — confirmed

Keep the existing UI design, components and assets where compatible. Audit responsive behavior, accessibility and performance; migrate Next-specific routing, image and runtime dependencies to Vite equivalents. Capture existing screen references before modifications. No full redesign without approval.

පරණ UI එක හොඳයි. වැරදි සහ mobile screen එකට නොගැළපෙන කොටස් විතරක් හදමු. UI මුලින්ම synthetic mock data සමඟ වැඩ කරන තත්ත්වයට ගෙන එමු.

Candidate navigation (not approved): Home, Videos, Library, Search, Profile. Exact layout and bottom navigation remain open. Profile is limited to basic account information and sign-out; no learning features in beta. Include loading, empty, offline and error states. English interface; original Japanese content titles may be displayed.

### 3.2 Access policy — confirmed / Login නීති

| Feature | Guest | Signed-in user |
|---|---|---|
| Homepage | Allowed | Allowed |
| Catalogue/search visibility | Allowed | Allowed |
| Watch video | Denied | Approved, non-banned users only; subject to content permission |
| Read PDF online | Denied | Approved, non-banned users only; subject to content permission |
| Download PDF | Denied | Approved, non-banned users only; subject to content permission |
| Progress / favorites / bookmarks / student learning history | Not included | Not included in beta |

Videos සහ PDFs භාවිත කරන්න Google Login සහ අවශ්‍ය account approval අනිවාර්යයි. අනුමත, ban නොවූ usersට video බලන්න, PDF online කියවන්න සහ download කරන්න පුළුවන්. Guest usersට catalogue සහ search බලන්න පුළුවන්. Watch, Read සහ Download actions වලට login අවශ්‍යයි. Admin permissions වෙනම server-side check කරන්න. Student learning features beta scope එකෙන් ඉවත් කර ඇත.

### 3.3 Sri Lankan registration / ශ්‍රී ලාංකික users සඳහා ලියාපදිංචිය

**Confirmed intent:** Target Sri Lankan users, require a Sri Lankan National Identity Card (NIC) for eligibility, and use Google OAuth for account login. The exact identity verification and approval method remains pending.

**Proposed registration flow:** Google sign-in → onboarding with clear privacy notice → eligibility check → approved or pending status → content access. Format validation may accept legacy nine-digit-plus-V/X and twelve-digit NIC formats, after checking authoritative specifications; format alone does not prove identity, citizenship or ownership. Do not claim official government verification without an authorized verification mechanism. Prefer minimal verification evidence (status, method and verification date) over storing full NIC values or card images. Do not collect real NIC data in frontend mock development. If raw NIC collection or duplicate detection is necessary, first approve a privacy/security design, retention and deletion policy, restricted access, and applicable legal requirements. Never log NICs or send them to public analytics, search indexes or client-visible admin lists. Use only synthetic test identifiers. Do not make NIC a password or Google account identifier.

Google Login එකෙන් user හඳුනාගමු. ශ්‍රී ලංකාවේ NIC එක අවශ්‍ය බව තීරණය කර ඇත. නමුත් NIC number එකේ format එක හරි වුණාට ඒ පුද්ගලයාගේ identity එක තහවුරු වෙන්නේ නැහැ. සම්පූර්ණ NIC numbers database එකේ තියාගන්නවාද, manual approval ද, වෙනත් verification method එකක්ද කියලා තව තීරණය කළ යුතුයි. අවශ්‍යම තොරතුරු පමණක් තබාගැනීම අපේ යෝජනාවයි.

### 3.4 Admin control panel (CPanel) / පාලන පුවරුව

**Confirmed scope:** Dedicated administrator-only web dashboard for daily usage, video activity, user list, and ban/unban controls. No student-facing analytics, progress, favorites, bookmarks, quizzes or personal learning history in beta.

| Admin function | Design / measurement |
|---|---|
| Users today | Unique signed-in users with qualifying app activity today; deduplicate by account ID |
| Active now | Estimated active app sessions from recent activity/heartbeats, not exact simultaneous video viewers |
| Video activity | Authorized video opens and unique viewers per title; label opens accurately, not confirmed playback or watch duration |
| PDF activity | Authorized read/download requests; do not equate an issued URL with a completed download (proposed) |
| User list | Account name/email, account status and last active time; no raw NIC display |
| Ban / unban | Server-enforced access revocation/restoration, reason, time and actor audit |
| Google account management | Proposed admin allowlist/invite by Google email; link to verified Google identity on sign-in; no creation of external Google accounts or password collection |

The dashboard is an internal admin panel, not the commercial cPanel hosting product. Define the daily reporting timezone before implementation. Use privacy-minimized events, server-side authorization, retention limits, indexed aggregate queries and synthetic dashboard data in the UI-first phase. Avoid tracking every video second: Google Drive iframe telemetry cannot reliably confirm play duration or completion. Separate page visits, video opens and confirmed playback if a future provider supplies reliable events. Keep admin permissions distinct from the ordinary Google-account allowlist; admin role assignment must require explicit authorization. Proposed roles are `admin` and `user`, with account states `pending`, `active`, `banned`. Deny protected API requests for pending and banned users, including with previously issued sessions; revoke sessions/refresh access where supported. Already issued R2 signed URLs may remain usable until expiry; separately managed Drive permissions must be revoked if applicable. Previously downloaded files cannot be recalled. Test all admin routes, role escalation attempts and ban bypass attempts.

Admin විතරක් භාවිත කරන control panel එකෙන් අද users කීදෙනෙක් ආවද, මොන videos open කළාද, users list එක සහ Ban/Unban බලමු. Google Drive player එකෙන් සැබෑ watch time හරියට මැනීමට නොහැකි නිසා දැනට video opens වෙනම පෙන්වමු. Adminට Google email එකක් add කර access දෙන්න පුළුවන් workflow එකක් යෝජනා කර ඇත; admin බලතල ලබාදීම වෙනම ආරක්ෂිත ක්‍රියාවක් විය යුතුයි. Student-side extra learning features නැහැ.

## 4. Video library / Video system

- Preserve the original course structure and teaching order (Nihongo no Mori-style): JLPT level → subject (e.g., N3 Grammar) → section → ordered lesson. Verify actual catalogue and authorized media availability.
- Maintain explicit `sort_order` fields per course, section and lesson; import the verified original order, never derive teaching order from filenames or search ranking. Show lesson sequence and Previous/Next controls; never require completion of previous lessons unless separately approved. Global search may link to a lesson, but must not reorder the course.

N3 Grammar වගේ course එකක් open කළාම මුල් පාඩමේ සිට අවසාන පාඩම දක්වා නිවැරදි order එකෙන් පෙන්වන්න. Search එකෙන් තනි lesson එකක් හොයාගත්තත් course order එක වෙනස් වෙන්නේ නැහැ.
- Store metadata and provider references in PostgreSQL; keep video bytes outside the app server and database.
- Use the existing Google Drive account as the first video provider. Test official embed on Safari, installed iPhone PWA and Android Chrome.
- Verify Google Drive sharing permissions independently from LMS login. An application login gate cannot make an externally public Drive link private. If per-user Drive permissions are necessary, verify the access-management workflow; no public sharing by default.
- Exact playback-position tracking, playback quality control and player telemetry are not guaranteed by Drive embeds. Student-facing last-opened lesson and manual completion are excluded from beta. Admin video-open events are not proof of playback.
- Use a replaceable provider contract so a later authorized migration to HLS or another provider does not require a complete UI rewrite.

Drive එකේ videos browser එකට direct ලැබෙන නිසා අපේ backend එකෙන් video bandwidth යවන්න අවශ්‍ය නැහැ. නමුත් 25 concurrent viewers සඳහා guarantee එකක් නැහැ. අදාළ users සමඟ අවසර ඇති beta playback test එකක් අවශ්‍යයි. දැනට Drive account capacity එකත් තහවුරු කර නැහැ.

## 5. PDF library / PDF පුස්තකාලය

### 5.1 Storage decision — confirmed, conditional

Selected: Google Drive for videos; Cloudflare R2 for PDFs. The user estimates the PDF collection at about 10 GB. Confirm exact bytes, provider storage units, existing usage, operations and current billing requirements before enabling R2. Leave headroom below the free allowance; no spending or billing activation without user approval. If the whole collection cannot fit without paid usage, propose an authorized smaller beta subset or an existing Drive storage fallback and obtain approval.

Videos Google Drive එකේම තියාගමු. PDFs Cloudflare R2 එකේ තියාගන්න B option එක තෝරාගෙන තියෙනවා. 10 GB කියන්නේ estimate එකක් නිසා ඇත්ත size එක ගණන් කරලා free quota එකට ඉඩ තියෙනවාද බලන්න ඕනේ. R2 එකට billing setup අවශ්‍ය නම් user approval නැතුව ඒක activate කරන්න එපා.

### 5.2 Import and metadata / Files එකතු කිරීම

Reuse the cleaned PDF collection. Confirm its latest inventory, file names, duplicates, exact size and publication rights. Do not re-run destructive cleanup or upload unapproved material. Maintain a stable metadata record per resource and a checksum for deduplication. Store binaries privately; never commit PDFs, original videos, access tokens or raw private logs to Git.

Candidate categories: JLPT N1–N5, textbooks, workbooks, past papers, reference, JFT and other approved materials. Map existing file classifications to the database; preserve original names as provenance. Unknown fields should be null or review-pending, not fabricated.

දැනට සකස් කරපු PDF library එක නැවත use කරමු. එකම PDF එක දෙපාරක් upload නොකර hash එකෙන් හඳුනාගමු. බෙදාහැරීමට අවසර ඇති files පමණක් publish කරමු.

### 5.3 Online reader and downloads — confirmed

Use PDF.js inside the app. Proposed features: mobile-friendly page rendering, zoom, page navigation, fullscreen where supported, loading indicator, errors and Download button. Lazy-load pages and test memory use with large PDFs on real phones. Use byte-range loading where supported; do not eagerly download the entire library. Verify CORS, signed URL lifetime, range behavior and expiry recovery.

Suggested security flow: verify user and resource permissions in Hono, then issue a short-lived signed GET URL for private R2. Do not expose signing keys. A signed URL can be shared until expiry, and permitted downloads can be copied; do not promise DRM or absolute prevention of redistribution. Do not proxy full PDFs through the Worker unless a separate cost and performance decision justifies it.

PDF.js reader එක අපේ design එකට ගැළපෙන විදිහට හදමු. Login වූ අයට read සහ download දෙකම දෙමු. Phone එකේ memory සහ data usage අඩු කරගන්න අවශ්‍ය පිටු පමණක් render කිරීම පරීක්ෂා කරමු.

## 6. Smart multilingual search / Search algorithm

### 6.1 Scope — confirmed

Metadata-based search only for beta: English, Japanese, numeric IDs, aliases and typo tolerance. No full PDF text indexing or paid AI search required in beta. The website interface remains English. A unified video + PDF global search is approved, with separate result-type filters (All / Videos / PDFs proposed). Keep ordered course browsing separate from search relevance ranking. Guests may search published metadata only; never disclose protected media URLs.

PDF නම Japanese විතරක් වුණත් English හෝ romaji වලින් හොයාගන්න පුළුවන් වෙන්න ඕනේ. ඒ සඳහා කලින් සකස් කළ metadata database එකක් භාවිත කරමු.

### 6.2 Example metadata (illustrative, not an actual inventory record)

| Field | Example |
|---|---|
| Internal ID | UUID |
| Stable human-facing resource ID | PDF-000125 |
| Japanese title | 新完全マスター文法 N2 |
| English title | Shin Kanzen Master Grammar N2 |
| Aliases | Shin Kanzen Master, Shinkanzen Master, しんかんぜんマスター |
| Level | N2 |
| Category | Grammar / 文法 |
| Year | Verified year or null |
| Type | Textbook |
| Provider reference | Private object key, server-only |
| Checksum | SHA-256 |
| Publication status | Draft / Published / Archived (proposed) |

**Proposed, pending approval:** Keep immutable UUIDs internally and assign sequential human-facing codes per resource type (`PDF-000001`, `VID-000001`). Never recycle codes or derive them from filenames, course position or database row counts. A bare number such as `125` may match either resource type; show both if both exist, and distinguish year matches clearly. Full codes match exactly. Video lesson order is independent of resource codes. Exact numbering format remains open.

PDF එකකට වෙනම number එකක් දීමත් video එකකට වෙනම number එකක් දීමත් මගේ යෝජනාවයි. Lesson number එක course එකේ order එකට පමණක් භාවිත කරමු. මෙය තවම user අනුමත කර නැහැ.

### 6.3 Algorithm / සෙවුම් ක්‍රමය

1. Normalize Unicode with NFKC, Latin case folding, whitespace and punctuation. `Ｎ２` becomes `N2`, `１２５` becomes `125`.
2. Normalize kana variants where appropriate, index Japanese substrings or Japanese-aware tokens, and index verified English, romanized and alternate titles. Do not invent translations or rely only on spaces to tokenize Japanese.
3. Parse exact resource IDs separately from level, year and free text. A pure number can prioritize matching resource number, while an explicit year filter or combined query should search year metadata. Confirm exact number behavior with the user.
4. Apply exact matches, then title/alias prefixes, then substring/partial matches, then bounded fuzzy matching. Use typo tolerance or a curated alias for observed searches such as `shinkansen master`; avoid confusing 新幹線 with 新完全 unrelated content.
5. Apply selected level/category/type/year filters and rank results consistently. Show suggestions and no-results messages.
6. Build a small authorized metadata index, separate from file bytes. Test a local search library (e.g., Fuse.js) against the real multilingual query corpus before selecting it. Expose only approved published catalogue metadata to guests; never send private storage URLs/keys in a public index.
7. Version the index and invalidate it when metadata or access changes. Measure initial load size, mobile memory, latency and relevance.

| Example query | Expected behavior |
|---|---|
| `shinkansen master` | Suggest relevant Shin Kanzen Master titles through typo/alias handling |
| `新完全マスター` | Match Japanese original title |
| `shin kanzen` | Match English/romanized aliases |
| `Ｎ２ 文法` | Normalize width and filter N2 grammar |
| `2019 past paper` | Match year and category |
| `125` / `PDF-000125` | Match stable resource number, subject to numbering decision |

Search එකේ වැදගත්ම දේ හොඳ metadata එකයි. AI එකක් හැම query එකකටම call කරන්න අවශ්‍ය නැහැ. වැරදි spellings සහ Japanese/English title variants realistic test queries වලින් පරීක්ෂා කරමු.

## 7. Architecture / System එකේ ව්‍යුහය

```mermaid
flowchart TD
  U[Mobile PWA / Desktop] --> W[Cloudflare Static Assets and Hono API]
  U --> A[Supabase Google Auth]
  W --> DB[Supabase PostgreSQL and RLS]
  W -->|Authorized signed URL| U
  U -->|PDF read / download| R[Private Cloudflare R2]
  U -->|Drive preview with Drive permissions| G[Google Drive Videos]
```

The app server handles identity, metadata and authorization, not bulk media traffic. The browser obtains media from the provider directly. This diagram represents the proposed target, not the audited legacy deployment.

## 8. CI/CD from the beginning / මුල සිට deployment

Do not wait until all features are complete. After a clean repository baseline, deploy the initial working UI shell to a development/preview environment and iterate through CI/CD. Incomplete features and mock data are acceptable in preview; failed builds, secrets, unlicensed content or unsafe deployments are not.

```text
Feature branch → GitHub Actions → lint/typecheck/test/build
             → preview deploy if checks pass → review → next update
             → approved release only → production
```

- Separate preview and production configuration, credentials, databases and permissions where needed. Restrict preview access when it contains nonpublic information.
- Automate build and tests and preview deployments after each successful change. Require explicit authorization for remote setup/deployments and merging into main; no production releases without approval.
- Use mock data until backend readiness. Never expose the broken legacy backend or actual private media through an early preview.
- Record commit, checks and deployment URL for each milestone; retain rollback capability. Keep spending disabled unless specifically approved.

මුලින්ම website එකේ වැඩ කරන UI shell එක deploy කරමු. ඊට පස්සේ හැම feature එකක්ම CI/CD හරහා update කරමු. Incomplete UI එක preview එකේ තිබුණාට කමක් නැහැ; build fail නම් deploy නොකරමු. Production එක වෙනම approval එකකින් release කරමු.

## 9. UI-first development roadmap / පියවරෙන් පියවර වැඩපිළිවෙළ

Define data contracts early, implement UI against typed mock data, and defer production backend until UI approval. A small isolated media feasibility check may happen early to prevent impossible UI requirements.

| Level | Mission | Exit gate / අවසන් කිරීමට අවශ්‍ය සාක්ෂි |
|---|---|---|
| LV-00 | Existing system audit | Audit exists; 36/100 findings tracked — complete |
| LV-01 | Product brainstorming | Decisions recorded here; user approves scope — in progress |
| LV-02 | Backup, Git baseline, CI/CD and initial preview | Backup verified; no deletions; working UI shell preview |
| LV-03 | Existing UI review and mobile design | Preserve visual baseline; approved targeted improvements |
| LV-04 | Complete frontend with mock data | Home, video, PDF library, search, auth/onboarding, basic profile and admin CPanel with synthetic analytics/user data tested |
| LV-05 | Metadata search prototype + PDF reader UI + PWA | Search corpus passes; installation and reader UX approved |
| LV-06 | Backend, database, RLS and Google login | Hono/API contracts, migrations, Google login, approved registration policy, admin roles, analytics and ban enforcement tests pass |
| LV-07 | Media providers and authorized catalogue import | Drive mobile playback, R2 signed access, PDF reader/download verified |
| LV-08 | Full frontend/backend integration | Agreed user access and administrator dashboard journeys and end-to-end tests pass |
| LV-09 | Security, performance and cost verification | Quotas, 25 concurrent target, mobile checks and release gates assessed |
| LV-10 | Controlled beta | User-approved rollout; 5 → 10 → 25 concurrent viewers |
| LV-11 | Feedback and optimization | Measured user feedback, reliability, cost and next-release decision |

**Current phase: LV-01 only.** Do not start implementation before scope approval. Preview deployments begin at LV-02, not at the end of development.

## 10. Repository organization / File structure (proposed)

```text
neverlost-japan/
  apps/web/             # React/Vite/PWA
  apps/api/             # Hono Workers
  packages/shared/      # Types, metadata schema, shared contracts
  supabase/migrations/  # Versioned database schema and RLS
  tests/e2e/            # Browser tests
  tests/load/           # Authorized load tests
  .github/workflows/   # CI/CD
  docs/                # Audit and supporting evidence
  NEVERLOST_JAPAN_PRODUCT_MASTER_PLAN.md
```

Archive the legacy implementation and offline content tools outside deployment inputs after verified backup. Preserve all original files until user approves any destructive action. No raw media, secrets, caches or generated build artifacts in Git.

## 11. Quality, security and beta gates / Beta එකට කලින් පරීක්ෂා කිරීම

- Verify Google Drive playback and actual sharing policy on real mobile devices; use consenting pilot users and authorized fixtures, not automated stress tests against third-party services.
- Test app endpoints and owned/mock media at 25 concurrent users and a modeled 150-user/day workload. Proposed initial app API p95 <500 ms and error rate <1%; refine using evidence. These are targets, not measured results.
- Verify guest denial and signed-in access for all protected resources, including direct API requests. Test admin isolation, pending/banned access denial, expired sessions, signed URL behavior, and privacy-safe registration and analytics.
- Test PWA installation on iPhone and Android, video playback, large PDF viewing and downloads, search accuracy, responsive layout and accessibility.
- Cache only appropriate static app assets in the service worker. Do not cache private documents, videos or authenticated responses by default. Offline media is not promised.
- Verify free-tier consumption, storage headroom, request volume, actual billing configuration and provider capacity. Stop or limit the pilot before unauthorized spend or material reliability problems.
- Confirm publication rights for every released video and PDF, even if the platform is free.
- Each level: plan → implement → build → test → independent review → correct → record evidence → approve gate. No fabricated test results.

## 12. Decision log / තහවුරු කළ තීරණ

| Decision | Status |
|---|---|
| Mobile-first serverless PWA, iPhone and Android first | Confirmed |
| Preserve existing UI; change only necessary parts | Confirmed |
| English-only website UI | Confirmed |
| Bilingual English + Sinhala master plan | Confirmed |
| UI first, backend later | Confirmed |
| Continuous preview deployment from early development | Confirmed workflow; actual deployment not yet authorized/executed |
| Login required for video, PDF reading and PDF download | Confirmed |
| Guest catalogue and search browsing (Q10-A) | Confirmed |
| Global video + PDF search (Q11-B) | Confirmed |
| Videos presented in original JLPT course/subject/lesson order | Confirmed |
| Sri Lankan learners; NIC required for eligibility | Confirmed intent; verification and data handling pending |
| Admin CPanel: daily usage, video activity, user list, bans | Confirmed |
| No student learning features in beta | Confirmed |
| Admin can add Google accounts | Requested; allowlist/invite and bypass/role rules pending confirmation |
| Separate stable PDF and video codes | Proposed; numbering undecided |
| English/Japanese/numeric metadata search, aliases and typo handling | Confirmed |
| Google Drive videos + Cloudflare R2 PDFs (Q7-B) | Selected; quota, billing and access feasibility pending |
| PDF.js custom reader (Q8-B) | Confirmed |
| 150 daily users, 25 concurrent viewers, 1.5h per user/day, $0 target | Confirmed targets; not yet verified |

## 13. Next brainstorming round / ඊළඟ ප්‍රශ්න

1. **Drive capacity (previous Q9):** Confirm total and available Drive storage and actual video collection size. Not yet answered.
2. **Resource numbering (Q12):** Separate PDF/video codes are recommended; approve or choose another format.
3. **Home and navigation:** Which sections should remain on the existing home screen? Should Videos and PDF Library have separate main navigation entries?
4. **Registration:** Should valid-format Sri Lankan NIC registration be automatically accepted (not verified identity), or should admins manually approve users after an agreed verification process?
5. **Admin Google account management:** Does adding a Google email pre-approve an ordinary user, or add another administrator? Should manually added users still satisfy NIC eligibility?
6. **Analytics timezone:** Sri Lanka time (Asia/Colombo) proposed for daily counts; confirm.

Later decisions: admin upload and metadata editing, detailed registration/invite rules, analytics retention, exact PDF inventory and rights, release acceptance thresholds.

**Blockers:** Real Drive capacity and playback, exact PDF size and publication rights, R2 billing/free-tier feasibility, resource numbering, NIC verification/privacy policy, admin Google account rules and remaining UI decisions. No implementation, deployment, provider account inspection or capacity tests have been performed for this plan update.

**Agent instruction:** Treat confirmed decisions as requirements, proposed decisions as options, and pending items as unresolved. Update this same Markdown file after each approved brainstorming round. Do not invent approvals, enable spending, disclose credentials, modify production or delete legacy work.
