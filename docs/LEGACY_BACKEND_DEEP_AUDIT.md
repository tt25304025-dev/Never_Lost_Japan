# LV-02B — Legacy backend deep audit
# පැරණි backend පද්ධතිය පිළිබඳ සවිස්තර විමර්ශනය

**Date / දිනය** — 8 December 2026  
**Scope / පරාසය** — Read-only static investigation of the legacy project and the copied frontend. The proposed architecture and contracts in this report are for review.

## 1. Executive summary / සාරාංශය

The copied frontend mixes **public Express catalogue and video calls** with **Spring Boot password authentication**. Spring also implements a separate MySQL-backed LMS and token-based streaming API that this frontend does not call. Neither service can serve as the migration authority for content. The configured catalogue import and Drive mapping are absent from the inspected roots. The strongest evidence for teaching order is the N3 Kanji snapshot covering 148 lessons. Other N1–N3 records can help recover identifiers and titles, with substantial gaps in original order, availability and permissions.

Japan Vitta has a separate 294-row index. All 294 referenced local paths matched files on disk. Of these, 233 are PDFs, with 223 distinct SHA-256 hashes. Fifty Japan Vitta PDF rows have Drive associations. These references belong to that collection and establish neither ownership nor a Nihongo no Mori video mapping.

දැනට frontend එක course සහ lesson දත්ත සඳහා Express භාවිත කරන අතර login සහ registration සඳහා Spring Boot භාවිත කරයි. Spring LMS සහ streaming API එක වෙනම තිබුණත් UI එක ඒවා භාවිත කරන්නේ නැත. ප්‍රධාන lesson import සහ Drive mapping files හමු නොවීය. N3 Kanji පාඩම් 148ක අනුපිළිවෙළට සාක්ෂි තිබේ. Japan Vitta PDF දත්ත වෙනම collection එකක් වන අතර, එහි Drive links තිබීම playback හෝ බෙදාහැරීමේ අවසර තහවුරු කරන්නේ නැත.

### Evidence and scope / සාක්ෂි සහ පරාසය

- Legacy root **O** is `C:\Projects\nihongomori`. Workspace root **W** is `C:\Projects\Never Lost Japan`. The audited frontend is `W/apps/web`. Spring paths below are relative to **J** = `O/platform/backend/src/main/java/com/neverlost/platform`, and **M** = `O/platform/backend/src/main/resources/db/migration`. **V** = `O/New folder/VideoTools`. **P** = `O/japanvitta/materials`.
- Read `W/docs/CURRENT_SYSTEM_MASTER_AUDIT.md` as historical context and used `W/docs/NEVERLOST_JAPAN_MASTER_WORKFLOW.md` v0.4 as the target. The plan is a brainstorming baseline awaiting implementation approval. LV-02A's report records the earlier copy and build. The current user-specified workspace contains the frontend. The earlier hyphenated destination was absent at this inspection.
- Compared all 104 files under the copied `app/`, `components/`, `lib/` and `public/` directories and six root dependency/configuration files against the old UI. All 110 matched byte-for-byte. The workspace also contains generated `.next/` and `node_modules/`. Its 132 MP4s are Video.js/mux.js dependency test fixtures inside `node_modules`. They were excluded from the content inventory.
- Verified behavior means source evidence. No runtime requests, exploits, service starts, database connections, media playback tests, credential use, or provider checks took place. Secret values, raw media URLs and provider object IDs are omitted. Public dependency lifecycle references supplement local manifests. Earlier runtime results are explicitly attributed.
- Paths and aggregate counts were checked locally. Application and legacy files received no writes. This report is the only new workspace file from LV-02B.

මෙහි “තහවුරු කළ” යන්නෙන් අදහස් කරන්නේ source files හෝ තැටියේ දත්ත පරීක්ෂා කළ බවයි. Services ධාවනය කර runtime results ලබාගෙන නැත. Frontend files 110ක අන්තර්ගතය පැරණි පිටපතට සමාන බව තහවුරු විය. v0.4 master plan එක target එක ලෙස ගෙන තිබේ.

## 2. Confirmed legacy inventory / තහවුරු කළ පැරණි පද්ධතිය

```mermaid
flowchart LR
  UI["Copied Next.js frontend"] -->|"Catalogue and lesson JSON · 4000"| E["Express POC"]
  UI -->|"Password auth · 8080"| S["Spring Boot"]
  UI -->|"Native video from returned URL"| E
  E --> L["Expected lesson import · missing"]
  E --> V["Local files or optional Drive map"]
  S --> DB["MySQL 8.4 · Flyway · JPA"]
  S --> CACHE["Dev MP4 cache · optional rclone"]
  N["Nginx · 8081"] -->|"Internal auth only"| S
  N -->|"Reads shared cache"| CACHE
  JV["Japan Vitta static index"] --> PDF["Local PDFs and separate Drive links"]
```

| Area / කොටස | File evidence and responsibility / සාක්ෂි සහ කාර්යය |
| --- | --- |
| Express POC | `O/neverlost-backend/server.js`, `package.json`, `package-lock.json`. One CORS-enabled server, read-only synchronous JSON catalogue, optional process-cached Drive map, static and bespoke local file delivery. Default port 4000. No DB, login, admin, PDF or search routes. |
| Spring LMS | `J/web/*Controller.java` and `web/dto/*.java`, `J/service/*.java`, `J/repository/*.java`, `J/domain/*.java`. Java 21, Spring Boot 3.4.1, MVC, JPA, Security, Validation and Actuator, MySQL Connector/J, Flyway and JJWT 0.12.6. Ports and runtime settings in `platform/backend/src/main/resources/application.yml`. |
| MySQL | `M/V1__init_schema.sql` creates nine tables using InnoDB and utf8mb4. `V2__fix_uuid_columns.sql` changes `audit_logs.user_id` to nullable `CHAR(36)`, already the shape in current V1. Copies under `platform/backend/target/classes` are build artifacts. Hibernate validates the migrated schema. No database dump or table contents were found in the scoped roots. |
| Container and proxy | `O/platform/docker-compose.yml` defines MySQL 8.4, a prebuilt Spring image, Nginx 1.27 Alpine and a Next Node 20 Alpine build. Host ports 3306, 8080, 8081, 3000 are mapped. MySQL uses a named volume, backend mounts the missing lesson import/test-video tree read-only, and backend/Nginx share a video cache with Nginx read-only. A separate rclone config mount is declared. `platform/backend/Dockerfile` copies a target JAR without compiling it. `UI/neverlost-japan/Dockerfile` installs packages, runs the Next build and copies standalone output. Compiled classes and a JAR are build artifacts, with no proof of a running database or deployment. |
| Nginx playback | `O/platform/nginx/nginx.conf` and `conf.d/stream.conf`. IP rate limit and internal authorization callback, then serves bytes from shared cache. No cache warming in the validation callback. Compose mounts the raw config. The internal-header placeholder has no demonstrated substitution step in that wiring. These are static integration risks. |
| Catalogue tools | `V/scripts/scrape_level_courses.py`, `dump_course_structure.py` and `scrape_kanji_titles.py` collect sidebar structure/text/external IDs. `collect_m3u8_urls.py`, `m3u8_capture.py`, `browser_download.py` and retry/audit wrappers are collection tools using browser sessions and external media utilities. `V/Import-All-Levels.cmd` refers to missing generator scripts under `neverlost-content/scripts` and invokes a move step. |
| Drive tools | `V/Upload-Videos-GDrive.ps1`, `Start-Upload-GDrive-Worker.ps1`, `upload-videos-gdrive.sh`, and account/reconnect/check scripts implement rclone staging, authorization and status checks. `Test-Manifest.ps1` is helper tooling. These files are historical workflow evidence. |
| Japan Vitta tools | `O/japanvitta/download_materials.py`, `index.html` and `P/{manifest.json,data.js,video-links.json}`. Downloader classifies and indexes files. The static HTML renders `window.__DATA` locally by section/category and order, and renders PDF/media links. No application API here. |
| Launchers | `O/Start-App.cmd`, `V/Start-App.ps1`, `O/Start-Platform.cmd` and `platform/Start-Platform.ps1`. Launch different service groups and write the old UI API environment setting. They were inspected statically. |
| Frontend and clients | `W/apps/web/lib/api.ts` targets Express, `lib/auth.ts` and inline login/register calls target Spring. Both use `NEXT_PUBLIC_API_URL` with different defaults. No generated OpenAPI contract or Next route handler found. |

Express එක local JSON catalogue එකෙන් data සකස් කරයි. Spring එක Flyway/JPA හරහා MySQL භාවිත කරයි. Nginx එක Spring වෙතින් token එක පරීක්ෂා කර shared cache එකෙන් video ලබාදීමට සැලසුම් කර ඇත. Japan Vitta index එක static file එකක් ලෙස වෙනම ක්‍රියා කරයි. Docker හෝ launcher settings තිබීමෙන් service එක දැනට වැඩ කරන බව තහවුරු නොවේ.

### MySQL data model / MySQL දත්ත ආකෘතිය

| Table | Verified structure and behavior / තහවුරු කළ ව්‍යුහය |
| --- | --- |
| `users` | UUID stored as `CHAR(36)`, unique email, full name, BCrypt hash, role `ADMIN/STUDENT`, enabled and timestamps. |
| `refresh_tokens` | Unique SHA-256 token hash, user FK, expiry and revoked flag. |
| `courses` | BIGINT ID, unique `(level_code, slug)`, title, description, image URL, order. |
| `sections` | Course FK, external section ID unique within course, title and order. |
| `lessons` | Section FK, numeric external lesson ID unique only within section, raw title, display number, order, video flag and source URL. Repository looks up by level, slug and external lesson ID across sections, so the SQL uniqueness scope is weaker than the route's identity assumption. |
| `video_assets` | One row per lesson, local/remote storage path, optional Drive ID, size and SHA-256 columns. Seeder populates paths and optional ID. Size/checksum fields alone do not establish recovered values. |
| `enrollments` | Unique user/course pair, timestamps with optional expiry. Watch authorization uses existence of the pair, without evaluating the expiry field. |
| `lesson_progress` | Unique user/lesson pair, watched seconds, completed flag and update time. |
| `stream_token_audit` | Token JTI primary key, user FK, lesson numeric ID without lesson FK in V1, expiry, first use and IP. |
| `audit_logs` | Optional UUID without user FK, action, resource, IP, user agent, JSON details and timestamp, indexed by user/time. |

Schema files වල tables සහ relationships තිබුණත් actual users, enrolments, media rows හෝ activity records තිබෙන බවට database export එකක් හමු වූයේ නැත.

## 3. Complete API surface / API endpoint ලැයිස්තුව

Routes below are relative to each legacy listener. Body and query default to none unless shown. `HEAD` on Express GET and framework-managed HEAD/OPTIONS behavior is implicit where handled by the relevant router, static middleware or CORS layer. Spring validation and `IllegalArgumentException` map to 400 problem details through `GlobalExceptionHandler.java`. Other framework, security, JWT and I/O errors are not uniformly normalized. No responses below were captured from a running service.

පහත වගු source එකේ route definitions සහ DTOs මත පදනම් වේ. Parameters, authentication සහ errors code එකෙන් හඳුනාගත් ඒවාය. Runtime response එකක් මෙහි වාර්තා කර නැත.

### Express / public catalogue and files

Evidence is `O/neverlost-backend/server.js`, especially lines 28–107 (file resolution), 111–144 (level), 148–193 (course), 197–224 (lesson), and 226–228 (health).

| Method and URL | Inputs and success response | Access, dependencies and consumer | Known problem / ගැටලුව |
| --- | --- | --- | --- |
| GET `/api/health` | None → 200 `{ok, lessons}` where `lessons` is row count. | Public. Reads lesson import. Operational use, no frontend call. | Missing/corrupt import makes health fail with file/parse error. |
| GET `/api/jlpt/:level` | `level` uppercased → `{level,courses:[{slug,title,lessonCount,videoCount,image}]}`. | Public. Flat lesson rows grouped by course insertion order, local image map. N1–N3 list cards, N3 hero, dashboard. | 404 for empty/unknown level. Counts use `hasVideo` flags. No independent course ordering. |
| GET `/api/course/:level/:courseSlug` | Uppercased level and exact slug → `{level,courseSlug,courseTitle,sections:[{id,title,lessons:[{lessonId,numberStr,title,displayTitle,hasVideo,sortOrder}]}]}`. | Public. Flat import, display-title transformation and section sorting. Shared course hero and accordion for N1–N3. | 404 if missing. Numeric section comparison assumes numeric IDs apart from `intro`. |
| GET `/api/lesson/:level/:courseSlug/:lessonId` | Level, exact slug and numeric coercion of lesson ID → `{level,courseSlug,courseTitle,lessonId,title,numberStr,sectionId,sectionTitle,hasVideo,videoUrl}`, URL or null. | Public. Import, local MP4 discovery, optional cached Drive map, request origin. Shared lesson player for N1–N3. | 404 if lookup fails. No strict integer validation. May return missing-file URL or incompatible iframe preview URL. |
| GET/HEAD `/videos/:level/:course/:file` | Path segments, optional range on GET → file headers/body, possibly partial MP4. | Public. Checks deployed path, then filename-based source fallback by level and numeric lesson ID. Browser native video uses URLs from lesson response. | Uncontained path construction and ambiguous source match. Fallback ignores course and can match an ID substring. |
| GET/HEAD `/videos/{remainingPath}` | Static path, optional Range → file headers/body or fallthrough/404. | Public. Express static target is the expected test-video tree. Native video may hit this mount. | One-day cache for static responses. No user authorization. |

### Spring / auth, LMS, stream and management

Evidence is `J/web/{Auth,Course,Stream,DevStream,InternalStream}Controller.java`, `J/web/dto/{Auth,Course,Stream}Dtos.java`, `J/security/SecurityConfig.java` and the corresponding services. Below, `Auth` means `{accessToken,refreshToken,user:{id,email,fullName,role}}`. `LessonSummary` means `{id,lessonId,numberStr,title,displayTitle,hasVideo,sortOrder,watchedSeconds,completed}`, where `id` is DB ID, `lessonId` is source ID and `watchedSeconds` may be null.

| Method and URL | Inputs and success response | Access, dependencies and consumer | Known problem / ගැටලුව |
| --- | --- | --- | --- |
| POST `/api/v1/auth/register` | JSON `{email,fullName,password}`. Valid email, name 2–255 and password 8–128. 200 `Auth`. | Public. AuthService, BCrypt, user/course/enrollment/refresh/audit repositories. `/register`. | Self-registration auto-enrolls all existing courses. Duplicate email gives a distinct error. No verified-email, approval, or login abuse policy. |
| POST `/api/v1/auth/login` | JSON `{email,password}`, nonblank password and valid email. 200 `Auth`. | Public. AuthenticationManager, user lookup, refresh store and audit. `/login`. | No observed login throttling or MFA. Different failures lack a consistent API envelope. |
| POST `/api/v1/auth/refresh` | JSON `{refreshToken}` nonblank. 200 replacement `Auth`. | No access bearer required. Signed refresh token plus unrevoked, unexpired hashed record. `lib/auth.ts` has a helper without an active caller. | No enabled-account check or locking/conditional revoke around consume-and-rotate. Subject is parsed but record identity drives issuance. |
| GET `/api/v1/auth/me` | None → `{id,email,fullName,role}`. | The auth wildcard permits anonymous requests but implementation dereferences a bearer-derived principal. User repository. No UI caller. | Missing principal can fail server-side instead of returning a controlled auth response. |
| GET `/api/v1/jlpt/{level}` | Level path → `{level,courses:[{id,level,slug,title,lessonCount,videoCount,imageUrl}]}`. | Bearer. Course and lesson repositories. No UI caller. | Returns empty list for unknown level, unlike Express. Per-course count queries. `imageUrl` differs from Express `image`. |
| GET `/api/v1/courses/{level}/{courseSlug}` | Level and slug → `{level,courseSlug,courseTitle,sections:[{id,title,lessons:LessonSummary[]}]}`. | Bearer. Course, section, lesson and progress repositories. No UI caller. | No enrolment check for metadata. Whole progress table read then filtered in memory. |
| GET `/api/v1/lessons/{level}/{courseSlug}/{lessonId}` | Level, slug, integer source ID → `{level,courseSlug,courseTitle,id,lessonId,title,numberStr,sectionId,sectionTitle,hasVideo,watchedSeconds,completed}`. | Bearer. Lesson join and current-user progress lookup. No UI caller. | No direct media URL by design. DB identity assumptions and missing-record 400 differ from Express. |
| POST `/api/v1/stream/issue` | JSON `{level,courseSlug,lessonId}`, nonblank strings and integer ≥ 1 → `{watchUrl,expiresInSeconds}`. | Bearer plus admin or enrollment, and lesson/asset presence. Stream JWT, JTI audit and access logs. No UI caller. | Expiry of enrollment ignored. Per-user “hourly” counter never resets and is process-local. URL carries bearer-like token. |
| PUT `/api/v1/lessons/{lessonDbId}/progress` | Numeric DB ID, JSON `{watchedSeconds,completed}`, seconds ≥ 0 → 204. | Bearer. Writes own progress through user/lesson/progress repositories. No UI caller. | No enrolment check, duration bounds or atomic concurrent first-write upsert. |
| GET `/api/v1/stream/dev/watch` | Query `t` plus optional `Range` → 200 or 206 `video/mp4` with byte headers. | HTTP bearer not required. Signed stream token, JTI audit and local/rclone cache. Consumer would be a configured issued watch URL. No active UI caller. | Development controller has no profile gate. Incomplete Range validation and replays accepted while token remains valid. |
| GET `/internal/stream/validate` | `X-Internal-Token` plus `t` from query or `X-Original-URI`/`X-Original-Url`. 200 empty body plus `X-Video-Rel-Path`. | Security chain permits path. Controller checks header and stream token. Nginx `/auth` is the intended consumer. | 403 for wrong header, 401 for missing/invalid token. Returns server-relative path and does not populate the cache. |
| GET `/actuator/health` | None → Actuator health JSON with status and configured detail visibility. | Public. Operational monitoring and application health indicators. No UI caller. | Internet reachability depends on port/proxy configuration. Runtime output unverified. |
| GET `/actuator/info` | None → Actuator info contributor object. | Public. Operational metadata. No UI caller. | Keep any replacement minimal and non-sensitive. Runtime output unverified. |

`/api/v1/admin/**` has a role matcher, with no registered admin controller in the source. There are no logout/revocation, Google OAuth, ban/unban, global search, PDF, or metadata administration endpoints in either application.

### Nginx and static surfaces / Nginx සහ static routes

| Method and URL | Inputs, response, access and consumer | Known problem |
| --- | --- | --- |
| GET/HEAD `/watch` prefix | Query `t`, optional range, token enforced by auth subrequest. Serves cached bytes with `Accept-Ranges` and `private, no-store` when the file is found. Intended browser playback target. | Missing cache file yields 404. Authorization endpoint checks a path without fetching it. |
| Internal `/auth` | Nginx subrequest forwards original URI and internal header to Spring validation. No public consumer. | Depends on a matched, securely provisioned internal token and working raw config. |
| Other Nginx paths | Catch-all returns 404. | No API reverse proxy for the public LMS here. |
| Japan Vitta `index.html` and local assets | Plain static HTML, data.js and local file/anchor navigation. | Direct static links would expose whatever the hosting server serves. There is no authorization service. |

Spring හි auth route හතරක්, LMS route තුනක්, stream/progress routes සහ health/info endpoints ඇත. `/me` සඳහා code එක user principal එකක් බලාපොරොත්තු වුවත් security rule එක anonymous requests නවත්වන්නේ නැත. Admin role check එකක් තිබුණද admin API එකක් හමු නොවීය.

## 4. Business logic and recovery / ව්‍යාපාර නීති සහ දත්ත ප්‍රතිසාධනය

### Course structure and teaching sequence / පාඨමාලා ව්‍යුහය

- **Hierarchy.** `server.js` groups flat rows by level, course slug and section ID. N1, N2 and N3 capture manifests include kanji, vocabulary, grammar, reading, listening, test and level-specific final-test slugs. The old UI displays N4/N5 links or cards in places, while the inspected active Nihongo no Mori catalogue routes are N1–N3. Japan Vitta has local N1–N5 PDF classifications. These facts describe separate collections.
- **Ordering.** Express sorts lessons by imported `sortOrder`, with `intro` first and numeric section IDs thereafter. Spring queries with explicit ordering but `DataSeedRunner.java` derives course rank from a hardcoded subject list and section rank from digits in the section ID. Source lesson `sortOrder` is read from the missing import. The presentation order in an HLS capture file reflects collection/retry activity and cannot establish teaching order.
- **Title handling.** Both services remove a leading numbered marker and may extract text inside Japanese corner quotes for compact display. Keep the captured title, display number, verified translations and derived label separately. The transform drops context and is suitable for display only. Course and lesson lookup should preserve original case-sensitive slugs and source identifiers through a crosswalk even if public slugs are normalized.
- **Media identification.** Legacy local storage and Drive lookup use a logical key of level/course/source lesson ID. Express prefers a local file, optionally tries an embedded preview from the row or map, then constructs a local URL. Local discovery uses a non-authoritative filename match. Spring stores one asset reference per lesson, optional `driveFileId`, and a provider-relative path. Cache lookup or rclone fetch uses that path. The app has no canonical URL-to-Drive reconciliation process in the inspected tree.
- **Users and admin.** Register lowercases email, hashes the password with BCrypt cost 12, assigns `STUDENT` and enrolls in all existing courses. Startup seeds a default admin before the course-seed guard and can enroll existing users in imported courses. Access tokens carry identity/role claims and the Spring bearer filter loads current user details. Refresh tokens are stored hashed and rotated. Admin authority can bypass enrollment for issuing a stream and gates an otherwise empty admin route namespace. No ban workflow, invite list or NIC eligibility mode exists.
- **Search and filtering.** `japanvitta/index.html` filters static data by section/category and sorts by `order`. Next search fields are presentation inputs, while Japanese/creator/JLPT chips retain selection locally. No catalogue query or actual unified search is wired. Reuse classification as metadata and implement search independently from course sequence.
- **Progress and audit.** Spring records per-user progress, login, registration, refresh and stream issuance. Reuse the audit-event concept and the distinction between media access issued and actual viewing. The master plan excludes learner progress, bookmarks, completion, favourites and personal history from beta.

පාඨමාලා අනුපිළිවෙළ හඳුනාගැනීමේදී source sidebar සහ විශ්වාස කළ හැකි `sortOrder` අගයන් ප්‍රධාන සාක්ෂි වේ. Capture file එකක පේළි අනුපිළිවෙළ හෝ MP4 නම පාඩම් අනුපිළිවෙළ ලෙස භාවිත නොකළ යුතුය. මුල් Japanese title එකත් කෙටි display title එකත් වෙනම තබන්න. Login, admin සහ media access සඳහා නව master plan එකේ policy භාවිත කරන්න.

### Recovery ledger / ලබාගත හැකි දත්ත

| Evidence | Verified local contents | Missing or decision needed / අඩු තොරතුරු |
| --- | --- | --- |
| `V/course-structure-n3-kanji.json` and `kanji-titles-n3.json` | 148 distinct IDs in identical sequence in both snapshots. The structure file places all lessons in the first section and has two empty entries. Exactly 22 titles match verbatim. The structure snapshot includes unavailable-text placeholders, while the title snapshot reports 148 title entries. Preserve both sources and flag disagreements. | Strong evidence for the 148-item order, partial evidence for section boundaries and title text. Confirm title corrections, source access and the approved release subset. |
| `V/videos-n1.txt`, `videos.txt`, `videos-n3.txt`, `videos-test.txt` | 923 N1 rows → 820 distinct parseable lesson keys. 1,263 N2 file rows → 1,256 parseable rows and 601 distinct keys, with seven rows lacking a parseable key. 540 N3 rows → 539 distinct keys. The test file has one row without a lesson key. Three-field rows contain title text, lesson-page reference and HLS pointer. The pipe seen in many lines is inside title text. The delimiter used for these fields is a semicolon. | 1,960 distinct N1–N3 composite keys across these three captures, with repeats within each level. Key and text recovery possible. No full catalogue coverage, original position, distinct provider files, playability or distribution rights established. |
| `V/missing-n1-audit.json` and `missing-n3-audit.json` | 47 N1 and 31 N3 records under `no_video` with parseable source lesson identifiers from page paths. Both `has_video` arrays are empty. | Historical observations. A record cannot establish that a lesson permanently lacks video. Reconcile overlaps and status by source key. |
| `V/Downloads-N1`, `Downloads` and `Downloads-N3` | Four local MP4s in N1 download folder, totaling 138,087,573 bytes, with title-style filenames. | Their names alone do not establish ID mapping. No lesson catalogue playable end to end was verified. |
| `O/neverlost-content/lessons-import.json`, `drive-video-map.json`, `test-videos/` and generator scripts | Paths referenced by Express, Spring seeding/Compose, launch/import tooling and historical notes. All absent in the scoped roots. Expected fields reconstructed from readers include course/section identity, lesson ID, title, number, order, flag, local path and optional source/Drive fields. | Authoritative N1/N2/N3 orders outside the recovered subset, normalized rows, Drive crosswalk, provider permissions and current availability. Staged import or read-only export from an authorized source is required. |
| `P/manifest.json` and `data.js` | `data.js` embeds the same 294-record manifest. Fields include section, category, display title, order, local path, source/download refs, status and optional video link. All 294 manifest paths resolve. Index comprises 233 PDFs, 49 ZIPs, 11 RARs and one JPG. | Archive contents uninspected and excluded from PDF byte totals. Manifest `downloaded` status is historical, not a rights or quality check. |
| `P` PDFs | 233 files, **6,572,756,569 bytes**. SHA-256 identified 10 duplicate groups, with 223 unique hashes totaling **5,829,708,552 bytes** if one binary per hash is retained. JLPT counts are N1 13, N2 17, N3 18, N4 74, N5 41. Remaining folders are A/L Japanese 24, O/L Japanese 15, JFT 15 and Other Books 16. All 233 match exact local paths in the manifest. | Scoped collection size, separate from any cleaned collection elsewhere and from usage or billing. Equal bytes may have multiple useful classifications. Preserve source rows and point them to one blob where approved. |
| `P/video-links.json` | 50 rows with title/category, PDF path and Drive link. All 50 paths match inventory PDFs. Parsed 50 distinct Drive file IDs in memory and omitted their values here. | Japan Vitta resource associations only. Sharing, ownership and availability were not checked. A separate, authorized decision is needed before importing these links under any video provider. |
| Titles and resource IDs | NIH lesson source IDs and title strings are recoverable as above. PDF titles come from the recorded listing. Of 294 Japan Vitta titles, 50 contain Japanese-script characters and all contain Latin letters. Neither manifest provides distinct validated Japanese/English title fields or a canonical public resource code. JPA DB IDs are generated and are separate from external lesson IDs. | Public resource code format and translations/aliases require approval and verification. Use nullable titles, aliases and year where absent. No invented translations or inferred permanent IDs from position. |
| `M/V1__init_schema.sql` and `V2__fix_uuid_columns.sql` | Recoverable relational model, constraints, statuses and ID distinctions. Source `DataSeedRunner.java` documents transformation and possible asset registration. | Current users, actual enrollments, actual progress, audits, seeded DB rows and any legacy user migration/consent policy are unknown. |

PDFs 233ක ප්‍රමාණය bytes 6,572,756,569කි. එකම hash එකට එක් binary එකක් ගත් විට files 223ක් සහ bytes 5,829,708,552ක් ලැබේ. Categories හෝ source rows ඉවත් කිරීමට මේ ගණනය භාවිත කළේ නැත. Japan Vitta Drive references 50ක් තිබේ. Nihongo no Mori සඳහා අවශ්‍ය Drive crosswalk එක මේවායින් ලබාගත නොහැක. N3 Kanji snapshots දෙකේ sequence එක සමාන වුවත් titles වෙනස් වූ records review කළ යුතුය.

## 5. Security investigation / ආරක්ෂක විමර්ශනය

These are static observations and conditional risks. Impact assumes the affected route or configuration is deployed and reachable.

| Priority and finding | Evidence and security requirement |
| --- | --- |
| **Critical exposure if deployed — seeded admin and default secrets** | `J/service/DataSeedRunner.java::seedAdmin` provisions a fixed admin credential and includes it in startup logging. `application.yml` contains fallback JWT signing, internal header and DB credential values; `platform/.env.example` and Compose are configuration evidence. Treat any previously used credentials as compromised, rotate through an authorized process, keep secrets server-side, and eliminate default accounts and secret-bearing logs. |
| **Critical exposure if reachable — public file delivery and path containment** | `server.js` exposes lesson media URL and file routes without auth. The custom handler joins user-derived segments and passes an absolute path to `sendFile` without a containment check. Spring `VideoCacheService.java` builds local/cache paths from stored asset metadata without normalized root and symlink checks, a conditional risk if that metadata is unsafe. Use provider object references drawn only from authorized records and remove legacy local file-serving paths from the new app. |
| **High — disabled account and stale session controls** | `JwtAuthenticationFilter.java` authenticates a loaded principal without checking `isEnabled()`. `AuthService.refresh` lacks an enabled-account check and its read/revoke/replace sequence can race. `StreamService.validateAndResolvePath` records use but does not reject reuse or check the current account/enrollment when redeeming. `ProgressService` permits own progress for any existing lesson ID. Use server-side fresh account status on every protected action, revocation strategy and RLS. |
| **High — privilege and enrollment gaps** | `SecurityConfig.java` permits all auth paths, including `/me` with a required principal. New accounts auto-enroll in all current courses. `StreamService.canWatch` ignores enrollment expiry. Admin permission exists without an administration workflow. Enforce independent role, status and resource predicates for each admin/media operation, with default denial and audit for changes. |
| **High — private media and user-data exposure** | Express generates URLs using request origin/Host and can emit raw provider preview URLs. `LessonPlayer.tsx` feeds the URL directly to the video element. Spring puts stream tokens in query strings, where request logs/history can retain them. Internal validation returns a storage path after shared-header/token checks. Spring audit records user ID, IP and user agent; access JWTs contain email. Use origin allowlists, no public provider references, short-lived capabilities, log redaction and retention limits. Drive permissions must remain effective outside the application, including after a ban. |
| **High — browser token and redirect handling** | `W/apps/web/lib/auth.ts` stores access/refresh tokens and profile in localStorage. Dashboard trusts cached profile presence. `app/login/page.tsx` passes the user-controlled `next` value to router navigation. Use the supported Supabase session design, validate internal redirect paths, and derive authorization from the server. Validate session payloads and minimize user data exposed to JS. |
| **High — broad service access and operational defaults** | `docker-compose.yml` publishes MySQL, Spring and Nginx by host port. Express CORS is open, Spring credentialed CORS uses a configured allowlist and CSRF is disabled for the stateless bearer chain. Auth/audit code trusts the first forwarded IP value. Secure the new proxy boundary and identity source, keep DB private, and apply Origin/CSRF defenses if cookie-based writes are selected. Verify the ingress model before using forwarded IP for audit or rate limits. |
| **Medium–high — validation and expensive work** | Express reads and parses the whole import per request. It coerces lesson IDs loosely and uses unvalidated row fields. Spring dev Range parsing does not fully validate syntax, bounds, or multiple/suffix ranges. In-memory stream count has no time window/cleanup. Whole-table progress load and repeated catalogue queries add pressure. Use schemas, bounded parameters and pagination, indexed queries, privacy-aware throttling and provider-handled media ranges. |
| **Sensitive operational artifacts** | `V/scripts/collect_m3u8_urls.py` and `browser_download.py` process browser cookies and HLS references. rclone scripts work with account tokens, and logs/config backups can carry sensitive data. Preserve privately, restrict access, and avoid importing raw logs, cookie files, URLs or archives into the public app/database. |
| **Dependency staleness and evidence** | Express manifest ranges differ from lock resolutions. Locked Express 4.22.2, cors 2.8.6, body-parser 1.20.5, qs 6.15.2. Express 4 remains a supported major under its latest-release policy. Spring Boot 3.4.1 is on a line whose open-source support ended at 3.4.13. Frontend lock uses Next 16.2.9 and React 19.2.4. Newer stable Next versions exist. Container tags are not resolved image digests. The prior master audit lists historical npm advisory counts. This mission verified versions and lifecycle only and did not rerun a dependency scan or assert vulnerability reachability. [Express support](https://expressjs.com/en/support/) [Spring Boot 3.4 release lifecycle](https://spring.io/blog/2025/12/18/spring-boot-3-4-13-available-now/) [Next.js releases](https://github.com/vercel/next.js/releases) |

ප්‍රධාන අවදානම් වන්නේ default admin සහ secret values, login නැතිව legacy media endpoints භාවිත කළ හැකි වීම, file path සීමා පරීක්ෂා නොකිරීම, සහ disabled users සඳහා session/stream checks අසම්පූර්ණ වීමයි. නව API එක සෑම protected request එකකදීම user තත්ත්වය, role එක සහ resource permission පරීක්ෂා කළ යුතුය. Private media URLs, tokens, NIC දත්ත හෝ පුද්ගලික තොරතුරු logs වලට යැවීම වළක්වන්න.

## 6. Copied frontend contracts / පිටපත් කළ frontend එකට අවශ්‍ය දත්ත

Base for entries below is `W/apps/web`. `japanese/nihongo-mori` is abbreviated as `/creator` in the table. The real URL paths retain their original prefix.

| Page or active component | Current data consumed and behavior |
| --- | --- |
| `app/page.tsx` and home `Header`, `HeroSection`, `SearchBar`, `CategorySection`, `PopularTopics`, `TrendingVideos`, `BottomNav` | No backend fields. Local titles, counts, category/link descriptors, images, and navigation; search is visual only. Preserve appearance using fixtures or component constants. |
| `app/japanese/page.tsx` and `JapaneseHero`, Japanese `SearchBar`/`FilterChips`, `TeacherCard`, `ContinueLearning` | No backend requests. Teacher cards have static names, images, tags, video/PDF counts and links; Continue Learning uses static placeholders. Do not carry student progress into beta models. |
| `app/japanese/nihongo-mori/page.tsx` and `CreatorHeader`, `CreatorHeroCard`, creator `SearchBar`/`FilterChips`, `CourseCard` | No backend exchange. Static creator data, level links, images, counts, labels and tags. Fixture strategy can migrate the catalogue links while preserving layout. |
| `/creator/jlpt-n{1,2,3}`, shared `components/japanese/jlpt-n3/LessonCard.tsx` | Fetches Express level list. Uses `courses[].slug,title,image,videoCount,lessonCount` for links, cards and counts, with level from route props. N3 `CourseHero.tsx` separately sums `courses[].videoCount`. N1/N2 hero and JLPT headers, filters, search and navigation are static/local. |
| `/creator/jlpt-n{1,2,3}/[courseSlug]`, shared `CourseHeroCard` and `ChapterAccordion` in `jlpt-n3` | Both fetch Express course by level/slug. Hero reads `courseTitle`, aggregates lesson count and `hasVideo` counts. Accordion consumes response order, `sections[].id,title,lessons`, and `lessons[].lessonId,numberStr,title` to render lesson links and sequence. It invents a UI row number when absent and passes placeholder duration and lock values to `jlpt-n1/chapter/LessonVideoCard`. `displayTitle` and `sortOrder` are present in types but no client sort is done. Header/navigation and image selection are local. |
| `/creator/jlpt-n{1,2,3}/[courseSlug]/lesson/[lessonId]`, `jlpt-n3/LessonPlayer.tsx` | Calls Express detail using level, slug, numeric source ID. Renders `courseTitle,numberStr,title,sectionTitle,hasVideo,videoUrl`. Back link uses route props. Other fields are contract metadata. Native video expects a browser-playable source. No Spring stream issuance, access gate, progress write or video.js wrapper usage. |
| `/creator/jlpt-n1/chapter/[id]` | Static redirect mapping 1–7 to kanji, vocabulary, grammar, reading, listening, test, and the N1 final-test slug. No API call. Useful for compatibility redirects, separate from teaching-order evidence. |
| `app/login/page.tsx` and `app/register/page.tsx` | POST Spring auth JSON. Forms consume success tokens and user via `saveAuth`; register also reads error detail/message when provided. Login uses `next` or dashboard. `lib/auth.ts` defines bearer/refresh helpers, with no importing feature using them. |
| `app/dashboard/page.tsx` | Reads local cached user presence, displays `fullName,email`, loads N1–N3 Express responses in a single `Promise.all`, renders `slug,title,lessonCount,videoCount`. One failed response rejects the group. Sign-out clears local keys. No server profile refresh or revoke. |
| Layout files and unused components | Root and nested layouts carry metadata, global styles, fonts, wrappers and manifest linkage. The unused N1 `LessonCard`, `chapter/ChapterAccordion` and `chapter/CourseHeroCard` are static. `VideoJsPlayer.tsx` accepts player props and does not fetch an API. No dedicated PDF library, global search results, Google onboarding, profile or administrator dashboard exists in this source. |

UI contracts සඳහා අවශ්‍ය fields ඉහත වගුවෙන් වෙන් කර ඇත. Landing, Japanese සහ creator pages බොහෝ දුරට local දත්ත පෙන්වයි. JLPT list/course/lesson සහ dashboard දත්ත Express වෙත යයි. Login සහ registration Spring වෙත යයි. Mock API එක UI එකට අවශ්‍ය fields සහ loading/empty/error තත්ත්ව පමණක් මුලින් ලබාදිය හැක.

## 7. Migration mapping / නව stack එකට මාරු කිරීම

**Plan requirements.** Preserve the mobile-first visual design and English interface. Guest browsing and metadata search are allowed. Watching videos and reading/downloading PDFs require an approved, non-banned account and content permission. Google sign-in, Sri Lankan NIC eligibility intent, and a separate admin panel for usage/video events, users and bans are part of the plan. Exact NIC verification/retention, allowlist rules, navigation, public resource numbering, reporting timezone and release limits remain undecided. Drive is the first video provider and private R2 is the conditional PDF selection. The $0 incremental spending target and 25 concurrent-viewer goal require later validation.

Master plan එකේ policy අනුව guest usersට catalogue සහ search ලබාදිය හැක. Video සහ PDF access සඳහා අනුමත, ban නොවූ account එකක් අවශ්‍යයි. NIC අවශ්‍යතාව තහවුරු වුවත් verification ක්‍රමය තවම තීරණය කර නැත. Drive සහ R2 තෝරාගෙන තිබුණද provider access, වියදම් සහ capacity පසුව තහවුරු කළ යුතුය.

| Legacy module | Decision | Replacement rationale / තීරණයට හේතුව |
| --- | --- | --- |
| React UI, visual CSS and appropriate assets | **KEEP** | Preserve approved appearance and local assets. Remove generated folders from build inputs through normal project tooling. |
| Next router, image wrappers, metadata, API clients | **REWRITE** | React/Vite/PWA with React Router and typed transport. Replace framework-dependent routing, image behavior and environment references. Keep compatibility redirects where useful. |
| Express routes and JSON reads | **REPLACE** | Hono/TypeScript routes with Postgres query adapters, consistent statuses and validated request/response DTOs. |
| Course grouping, display label, source lookup and ordering | **REUSE LOGIC** | Preserve verified source relationships, numbered labels and ordered lists. Encode explicit order and validate unique scoped keys. Keep title normalization separate. |
| Spring LMS MVC, DTOs and JPA | **REWRITE** | Adapt useful DTO concepts to a single typed Hono API. Drop the duplicate LMS/API surface. |
| MySQL tables and Flyway | **REPLACE** | Versioned Supabase PostgreSQL migrations, RLS and source IDs. Legacy SQL is reference evidence. |
| Password auth, custom JWTs, refresh storage and seeded admin | **REPLACE** | Supabase Auth + Google OAuth, verified identity, server-side status and least-privilege admin role. Omit legacy credentials and token records from migration. |
| Enrollment/access checks | **REWRITE** | Published visibility, account approval and ban status, role and per-resource policy. Auto-enrollment is outside the new beta access model. |
| Event and audit semantics | **REUSE LOGIC** | Separate auth/admin/security actions from media-access issuance and aggregate daily activity. Minimize identifiers and retention. |
| Stream issue/validate, local MP4 service and rclone cache | **REPLACE** | Drive provider interface and authorized browser preview with independent Drive permissions. Provider feasibility remains a gate. |
| Nginx, Docker and legacy launchers | **ARCHIVE** | Preserve operational evidence privately. Use Cloudflare Workers and Static Assets for the approved target. Old launchers would change environment state. |
| VideoTools metadata snapshots and source parsing rules | **REUSE LOGIC** | Read-only parsing of authorized local archives and deterministic recovery with conflict logs. Avoid relying on retry order or running browser collection. |
| Scrapers/downloaders, rclone account scripts, yt-dlp binaries and logs | **ARCHIVE** | Keep as restricted historical material. They are outside runtime, deployment and ordinary import flows. |
| Japan Vitta metadata/index and PDF categorization | **REUSE LOGIC** | Use verified categories, provenance, stable IDs and checksums. Port the useful classifier and filters separately from raw download URLs. |
| Local PDF serving and Japan Vitta static direct links | **REPLACE** | Private R2 with authorized signed GET, browser PDF.js and downloads from the provider, conditional on cost, rights and quota. |
| Lesson progress, student bookmarks/favorites/history and Video.js playback | **NOT REQUIRED** | Excluded from beta or superseded by Drive embed. Retain old source under the read-only constraint. |

### Proposed Hono architecture / යෝජිත Hono ව්‍යුහය

```mermaid
flowchart LR
  B["React / Vite PWA"]
  W["Cloudflare Worker · Hono API"]
  A["Supabase Auth · Google OAuth"]
  D["Supabase PostgreSQL · RLS"]
  P["Private R2 PDFs"]
  G["Google Drive videos"]
  B -->|"Metadata, profile, admin, access intent"| W
  B <-->|"Sign-in and session"| A
  W -->|"Verify identity and status · policy and queries"| D
  W -->|"Server-side signing"| P
  W -->|"Playback or PDF access descriptor"| B
  B -->|"PDF.js / download"| P
  B -->|"Provider-authorized embed"| G
```

- **Routes.** Candidate public routes under `/api/v1` are `GET /levels/:code/courses`, `GET /courses/:courseId`, `GET /lessons/:lessonId`, `GET /resources/:resourceId` and `GET /search` with bounded `q,type,level,category,year,cursor,limit`. `GET /me` returns only the authenticated caller's safe profile and status. `POST /resources/:resourceId/access` with `{purpose}` authorizes `watch`, `read` or `download`; sensitive responses use `private, no-store`. Keep Google signup/login/refresh under Auth. Existing UI route identifiers can map via a server-side lookup or a migration adapter.
- **Admin.** Candidate `GET /admin/usage` and `GET /admin/video-activity` with date/pagination, `GET /admin/users` with status/filter/cursor, and `PATCH /admin/users/:userId/status` with `{status,reason}`. Scope the response to authorized operators. Put allowlist/invite administration behind a separately approved policy and never accept client-provided role assignments.
- **Implementation layout.** Follow the master plan's `apps/web`, `apps/api`, `packages/shared` and `supabase/migrations`. Hono layers are request schema, session verification, policy check, application use case, repository/provider adapter, response validation and redacted event logging. Use one documented error vocabulary (`400` malformed, `401` unauthenticated, `403` denied, `404` missing/unpublished, `429` throttled, `503` provider unavailable). No user/service keys in public catalogue results.
- **Media policies.** An application gate does not override Drive sharing. Require provider-level privacy and a tested revocation/access workflow before launch; Drive preview suitability is unresolved. Keep PDFs private, keep expiry short and validate open/range/CORS and reauthorization flows on mobile. An issued URL can persist until expiry. Record authorized opens or intents as such. App activity can estimate active app sessions but doesn't measure playback.

Public metadata සහ private media access වෙන් කර තබන්න. Hono API එක Auth identity, account status සහ access policy පරීක්ෂා කරයි. PostgreSQL RLS එකද user සහ publication සීමා කරයි. Browser එක Drive/R2 වෙතින් media ලබාගන්නා නිසා Worker හරහා විශාල video/PDF transfer අවශ්‍ය නොවේ. ඇත්ත Drive sharing policy එකෙන් අවසර තහවුරු කළ යුතුය.

### Proposed Supabase schema / යෝජිත Supabase දත්ත ව්‍යුහය

Use UUID keys, UTC timestamps, explicit status/check constraints, and reviewed SQL migrations. The following is a design proposal.

| Relation | Key fields and constraints |
| --- | --- |
| `profiles` | `user_id` PK/FK to `auth.users`, display name, account state `pending/active/banned`, role `user/admin`, timestamps. Derive verified email from Auth. Service-controlled role/status. |
| `eligibility_reviews` | User FK, status, method, review timestamp and authorized actor. Minimal evidence, with raw NIC out of the baseline design. Optional `access_invites` only after approval of matching, expiry and role rules. |
| `levels`, `courses` | Stable level code `N1..N5`, explicit sort order and publication. Courses FK to level, unique level/slug, provenance, language-aware titles, cover and order. |
| `sections`, `lessons` | FK hierarchy, explicit order scoped to parent, external IDs and source-order evidence. Enforce same-course section ownership. If public legacy lookup uses course-wide source lesson ID, constrain that key or maintain an unambiguous source-key crosswalk. |
| `resources` | UUID, kind `video/pdf`, optional stable unique public code, verified optional level/category/year/titles and publication/rights status. Video relation to lesson via FK/link table with explicit ordering if more than one asset is required. Keep reviewed categories normalized and allow multiple classifications if needed. |
| `resource_sources` and `resource_aliases` | Restricted source locator, original label/provenance, import batch, conflicts/review status. Separate curated aliases with language and normalized value. Permit published metadata aliases only in guest search. |
| `media_assets` | Private relation from resource to provider/file ID or R2 key, MIME type, byte count, optional checksum, permission/availability state and verified timestamp. PDF SHA-256 can deduplicate physical objects while preserving metadata associations. Never expose provider IDs or object keys in guest projections. |
| `activity_events` and `admin_audit_events` | Actor where needed, action, time, resource, correlation/idempotency key and minimal status context. Index time, actor, resource and action for aggregation. Append-only/admin-scoped with retention rules. Keep ban operator/reason in admin audit, not public profile. |
| `import_batches` | Audit source/checksum, counts, parser version, review outcome and reconciliation report. Stage before promotion. Enforce unique source-scoped keys to support idempotent reimports and stable identities. |

**RLS and service access.** Use reviewed public metadata projections backed by policies for published records. Scope own profile access to `auth.uid()` and deny direct self-updates of role, status or eligibility. Deny public direct access to assets/provenance/private events. Privileged paths must check active admin status on each request, with evidence for policy changes. If a narrowly scoped server credential bypasses RLS, explicitly enforce the same policy in Hono/repository operations and keep it out of the browser. Quarantine unverified imports and avoid replacing reviewed values in retries.

පෙළ සහ ordering සඳහා explicit columns, source IDs සඳහා crosswalk එකක්, සහ private media references සඳහා වෙනම table එකක් යෝජනා වේ. Userට තමන්ගේ profile එක පමණක් කියවිය හැකි අතර role/status වෙනස් කිරීම server එකෙන් පාලනය කළ යුතුය. NIC verification සඳහා අත්‍යවශ්‍ය අවම සාක්ෂි පමණක් තබන්න.

### Proposed shared TypeScript contracts / යෝජිත TypeScript contracts

These are illustrative public DTOs and a transport boundary. Use shared runtime validation and derive types from the schemas when implementing. IDs are stable application identifiers. Legacy numeric IDs belong to the lookup adapter. Publication order is API-defined. A `null` field means unverified or absent, including translations and unapproved public codes.

```ts
export type Id = string;
export type LevelCode = "N1" | "N2" | "N3" | "N4" | "N5";
export type AccountState = "pending" | "active" | "banned";
export type Role = "user" | "admin";
export type ResourceKind = "video" | "pdf";
export type MediaPurpose = "watch" | "read" | "download";

export interface Titles {
  displayTitle: string;
  titleJa: string | null;
  titleEn: string | null;
}

export interface LevelSummary {
  code: LevelCode;
  sortOrder: number;
  courseCount: number;
}

export interface CourseSummary extends Titles {
  id: Id;
  level: LevelCode;
  slug: string;
  imageUrl: string | null;
  sortOrder: number;
  lessonCount: number;
  videoCount: number;
}

export interface LessonSummary extends Titles {
  id: Id;
  numberLabel: string | null;
  sortOrder: number;
  videoResourceId: Id | null;
}

export interface SectionSummary extends Titles {
  id: Id;
  sortOrder: number;
  lessons: LessonSummary[];
}

export interface CourseDetail extends CourseSummary {
  sections: SectionSummary[];
}

export interface LessonDetail extends LessonSummary {
  course: Pick<CourseSummary, "id" | "level" | "slug" | "displayTitle">;
  section: Pick<SectionSummary, "id" | "displayTitle">;
  previousLessonId: Id | null;
  nextLessonId: Id | null;
}

export interface ResourceSummary extends Titles {
  id: Id;
  publicCode: string | null;
  kind: ResourceKind;
  level: LevelCode | null;
  category: string | null;
  year: number | null;
  lessonId: Id | null;
}

export interface SearchQuery {
  q: string;
  type?: ResourceKind;
  level?: LevelCode;
  category?: string;
  year?: number;
  cursor?: string;
  limit?: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface AccountProfile {
  id: Id;
  displayName: string | null;
  email: string;
  role: Role;
  status: AccountState;
}

export interface AdminUser extends AccountProfile {
  lastActiveAt: string | null;
}

export interface AdminUsage {
  date: string;
  timeZone: string;
  uniqueActiveUsers: number;
  estimatedActiveSessions: number;
}

export interface AdminVideoActivity {
  resourceId: Id;
  title: string;
  authorizedOpens: number;
  uniqueOpeningUsers: number;
}

export interface AdminStatusChange {
  status: AccountState;
  reason: string;
}

export type MediaAccess =
  | { kind: "drive-embed"; embedUrl: string }
  | { kind: "signed-pdf"; url: string; expiresAt: string };

export interface RequestMediaAccess {
  purpose: MediaPurpose;
}

export interface ApiError {
  code: "INVALID_INPUT" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND"
    | "RATE_LIMITED" | "PROVIDER_UNAVAILABLE" | "INTERNAL";
  message: string;
  requestId: string;
}

export interface CatalogueClient {
  levels(): Promise<LevelSummary[]>;
  courses(level: LevelCode, cursor?: string): Promise<Page<CourseSummary>>;
  course(id: Id): Promise<CourseDetail>;
  lesson(id: Id): Promise<LessonDetail>;
  resource(id: Id): Promise<ResourceSummary>;
  search(input: SearchQuery): Promise<Page<ResourceSummary>>;
}

export interface ProtectedClient {
  me(): Promise<AccountProfile>;
  access(id: Id, input: RequestMediaAccess): Promise<MediaAccess>;
}
```

Return URLs only from the protected access operation. `embedUrl` is a provider endpoint for already authorized users and carries no promise of independent application revocation. For numeric IDs, separate exact approved public-code matching from lesson sequence and year filters. Normalize NFKC, whitespace, case and controlled kana variants. Rank exact code/title and verified alias matches first, then prefixes and substrings, followed by bounded fuzzy matching. Keep multilingual relevance fixtures and stable pagination. Search must never reorder course navigation.

## 8. Implementation sequence and gates / ක්‍රියාත්මක කිරීමේ අදියර

| Step | Deliverable and acceptance evidence | Dependencies and risks / අවශ්‍යතා |
| --- | --- | --- |
| **1. Approve scope and preserve baseline (LV-01–03)** | Confirm master plan decisions and capture the existing mobile/desktop appearance and route matrix. Exercise a clean local mock shell at the appropriate phase. Prior `UI_MIGRATION_REPORT.md` reports the Next `/login` Suspense prerender blocker; current source still uses `useSearchParams` there without a local boundary. The build was not rerun for LV-02B. | Owner approval and visual baseline. Fix or retire the affected route as appropriate during authorized UI work. Any preview/CI remote setup is separately authorized. |
| **2. Recover metadata offline in parallel after approval** | Write a read-only importer later, with fixtures for semicolon capture variants, normalized source IDs, title conflicts and missing ordering. Stage, compare and count records before promotion. Preserve source order only where observed, label uncertain sections, maintain provenance, deduplicate PDF bytes by hash while retaining relationships. | Missing import/source export, catalogue rights and cleanup inventory. Keep originals, paths and permissions private. Never run existing move/download/upload scripts during recovery. |
| **3. Typed fixture-driven UI (LV-04)** | Share runtime schemas and build a mock adapter behind the public/protected interfaces. Synthetic fixtures include ordered levels/sections, JP/EN titles, duplicate aliases, missing media, errors/empty/loading/offline, short-lived mock links, and guest/pending/active/banned/admin roles. Build home, video, library, search, onboarding/profile and admin flows with synthetic data and preservation checks. | UI approval before production backend. Use synthetic media, accounts and eligibility states. Preserve keyboard and mobile behavior, and test legacy route redirects without calling legacy endpoints. |
| **4. Prototype search, reader and PWA (LV-05)** | Verify JP/EN/numeric search precision and exact IDs on a controlled corpus. Use licensed/synthetic PDFs to prove page rendering, lazy ranges and mobile memory. Test install/offline shell. An independently authorized media feasibility check can run early. | Algorithm and reporting decisions pending. Service worker caches app assets only by default. No private media or authenticated responses in shared caches. |
| **5. Implement API, database and identity (LV-06)** | Under explicit authorization, establish schema and RLS locally first, then Hono routes and Supabase Auth integration. Contract tests cover guest metadata, pending/banned media denial, active access, ID scoping, malformed requests and role isolation. Concurrency tests cover idempotent imports and admin updates. | Approve NIC process/retention, Google identity linking/invite policy, admin bootstrap, allowed origins, rate limits and event retention. Verify stale sessions deny access. No legacy credential migration by default. |
| **6. Validate providers and import an approved subset (LV-07)** | Review Drive file crosswalk and rights, test private embeds and ban/revocation behavior on Safari, installed iPhone and Android Chrome with consenting pilot users. Prove signed R2 access, expiry, Range/CORS, PDF.js and download behavior. Review an import diff and publish only reviewed rows. | Drive ACL/capacity and missing crosswalk. R2 provider cost/billing, total approved bytes and headroom remain unknown. Approval is required before creation, upload or spend. |
| **7. Integrate and verify (LV-08–09)** | Switch adapter from mocks to approved API. Run Vitest contract/RLS and service checks, Playwright journeys, owned/mock load tests at planned app concurrency, and real-device checks. Set reporting timezone and validate aggregate deduplication and metric labels. Verify no credentials, private URLs or personal data in public artifacts/logs. | Model the 150 daily/25 concurrent target. Test owned endpoints only for automated load. Agree latency/error and cost limits. Drive playback opens are distinct from measured view time. |
| **8. Controlled rollout (LV-10–11)** | Only after release authorization, staged pilot at 5, then 10, then up to 25 concurrent viewers with measured reliability, cost limits, rollback and account/access audits. | Brand/UI, rights, rights-based provider policy, privacy, cost and operational owner sign-off. |

මුලින් scope අනුමත කර design baseline එක රැකගන්න. ඊළඟට synthetic mock data සහ shared contracts සමඟ UI හදන්න. Search, PDF reader සහ PWA එක‍ පරීක්ෂා කළ පසු local RLS සහ API policy පරීක්ෂා කරන්න. සැබෑ Drive/R2 data සඳහා provider permissions, quota, rights සහ user approval ලැබුණු පසු පමණක් migration ආරම්භ කළ හැක.

## 9. Migration readiness / මාරු කිරීමේ සූදානම

| Area | Readiness / සූදානම |
| --- | --- |
| Architecture, contracts and mock frontend design | **Ready for review.** Existing requests and target stack are mapped and typed fixture work can be designed once the scope is approved. |
| Offline recovery | **Partially ready.** N3 Kanji sequence, candidate N1–N3 lesson keys and indexed PDF inventory are available. Recover the full catalogue/order and resolve title/section conflicts. |
| Real catalogue import and media integration | **Blocked.** Missing authoritative lesson import and Nihongo no Mori Drive crosswalk. Rights, Drive permissions/capacity/mobile playback and R2 billing/quota/headroom need verification. |
| Identity, admin and release | **Blocked.** Approve eligibility/NIC privacy policy, Google invite semantics, role assignment and event retention/timezone. Enforce bans and prove RLS/provider boundaries. No runtime or capacity evidence was generated in this mission. |

**Assessment** — The evidence supports designing the mock-first migration and a non-destructive metadata recovery workflow. Production implementation, content publication and migration cutover remain gated by scope approval, data recovery, rights, provider feasibility and security decisions. The legacy stack should remain offline during this work.

**නිගමනය** — Mock-first migration එක සැලසුම් කිරීමට සහ පැරණි data ආරක්ෂිතව ප්‍රතිසාධනය කිරීමට ප්‍රමාණවත් සාක්ෂි තිබේ. Production සඳහා තවම සූදානම් නැත. සම්පූර්ණ catalogue/order, Drive mapping, අන්තර්ගත අවසර, NIC/privacy policy සහ provider පරීක්ෂණ අවසන් කළ යුතුය.
