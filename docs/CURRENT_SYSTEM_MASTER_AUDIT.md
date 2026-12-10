# Current System Master Audit

**Snapshot:** 5 December 2026  
**Scope:** `C:\Projects\nihongomori` as supplied  
**Release decision:** Hold the external beta. **System health: 36/100.**

## 1. Executive Summary

NeverLost has a Next.js learning UI, a working-in-isolation Express catalogue prototype, a separately buildable Spring Boot LMS backend, and standalone media and study-material tooling. The UI reads catalogue and video responses from the legacy API and submits credentials to the Spring API. Both clients share one public base-URL setting. The checked-in launch configurations choose different servers and provide no routing layer to make both contracts available at that origin.

The production frontend build fails at `/login`. Express starts but its catalogue and health return HTTP 500 with the supplied files. A one-lesson synthetic fixture restored the normal catalogue routes. Spring builds, but a successful MySQL-backed startup was unavailable to verify. The configured Nginx path authorizes and reads an existing cache file without invoking the cache loader. Google sign-in, course administration, and student-facing progress are absent or unwired.

The source contains publish-blocking media access and configuration weaknesses. Resolve authorization, the media origin, and the production build before putting student data or licensed media on a public endpoint. No observed evidence supports a commitment to 100 simultaneous video viewers or zero additional cost.

**Evidence labels:** Runtime = observed in isolated execution. Source = directly evidenced by implementation or configuration. Estimate = explicit workload model. Pending = depends on unavailable runtime, service, or records.

## 2. Complete Project Inventory

The recursive inventory includes hidden files, ignored files, generated output, binary assets and the nested Git directory. It counted **5,177 files and 10,933,230,827 logical bytes** before this report. Rows are disjoint. Base directories used in the table are relative to the workspace. Section 22 gives the exact path-inventory check and the individual first-party file list.

| Location | Files | Logical bytes | Contents and treatment |
| --- | ---: | ---: | --- |
| Workspace root | 2 | 348 | Two byte-identical Windows launchers |
| `UI/` directly | 7 | 12,304,208 | PNG design references, outside the app's public folder |
| `UI/neverlost-japan/` directly | 13 | 186,565 | Config, instructions, lock, env, Dockerfile and TypeScript cache metadata |
| `UI/neverlost-japan/app/` | 24 | 72,059 | 22 TSX routes/layouts, CSS and favicon |
| `UI/neverlost-japan/components/` | 34 | 117,866 | React UI and player components |
| `UI/neverlost-japan/lib/` | 2 | 4,138 | API and auth clients |
| `UI/neverlost-japan/public/` | 44 | 47,107,499 | 31 PNGs, 7 JPEGs, 5 SVGs, web manifest |
| `UI/neverlost-japan/.next/` | 1,419 | 617,775,987 | Existing generated Next output and cache |
| `neverlost-backend/` | 4 | 39,384 | Express entry point, npm manifests, README |
| `platform/` directly | 4 | 10,210 | Compose, sample env, Windows launcher, README |
| `platform/docs/` and `platform/nginx/` | 4 | 9,126 | Two design/deployment guides and two Nginx configs |
| `platform/backend/` directly | 2 | 3,696 | Maven POM and runtime Dockerfile |
| `platform/backend/src/` | 53 | 95,583 | 50 Java sources, 2 SQL migrations, runtime YAML |
| `platform/backend/target/` | 73 | 62,440,972 | Compiled classes, resources, two JARs, Maven metadata |
| `New folder/VideoTools/` directly | 73 | 3,645,445 | 29 PS1, 11 CMD, a shell script, 3 Markdown, 6 text/example inputs, 4 JSON, 19 logs |
| `New folder/VideoTools/scripts/` | 25 | 189,465 | 17 Python sources, a requirements file, 7 bytecode files |
| `New folder/VideoTools/Downloads-N1/` | 4 | 138,087,573 | Four MP4s. `Downloads/` and `Downloads-N3/` are empty |
| `New folder/VideoTools/N_m3u8DL-RE/` | 598 | 27,623,438 | One Windows executable and 597 logs in `Logs/` |
| `New folder/VideoTools/logs/` | 19 | 3,211,385 | Operational logs, inventoried by metadata |
| `New folder/yt-dlp/` directly | 19 | 1,524,264 | Third-party manifests, docs, licenses, wrappers and hidden config |
| `New folder/yt-dlp/.git/` | 28 | 66,515,145 | Third-party Git objects, refs, hooks and metadata |
| `New folder/yt-dlp/.github/` | 30 | 119,369 | Upstream CI and repository configuration |
| `New folder/yt-dlp/bundle/` and `devscripts/` | 54 | 376,954 | Upstream packaging and development tools |
| `New folder/yt-dlp/test/` | 84 | 908,492 | Upstream tests and fixtures |
| `New folder/yt-dlp/yt_dlp/` | 2,255 | 20,603,636 | 1,128 Python sources, 1,122 bytecode files and 5 other upstream files |
| `japanvitta/` outside `materials/` | 5 | 108,478 | Downloader, static HTML, docs, log and bytecode |
| `japanvitta/materials/` directly | 4 | 275,626 | Two JSON data files, browser JS data, text status/index |
| `japanvitta/materials/al-japanese/` | 24 | 119,494,502 | PDFs |
| `japanvitta/materials/books-and-papers/` | 138 | 5,567,198,584 | 82 PDF, 48 ZIP, 8 RAR across N1–N5 |
| `japanvitta/materials/jft/` | 19 | 1,266,061,384 | 15 PDF, 3 RAR, 1 ZIP |
| `japanvitta/materials/lessons/` | 81 | 2,715,081,203 | PDFs |
| `japanvitta/materials/ol-japanese/` | 16 | 15,397,077 | 15 PDF and 1 JPEG |
| `japanvitta/materials/other-books/` | 16 | 246,641,166 | PDFs |

There is no Git metadata at the workspace root or application directories. The only discovered repository is the upstream `New folder/yt-dlp/.git`. It is clean on `master` at `acf8ab7a6` dated 25 May 2026, with `origin/master` and `origin/HEAD` recorded locally, 23,830 reachable commits, and a non-shallow history. The preceding inspected commits were `dd17897ea`, `98e42eb04`, `b536d72c8`, `e534a3261`, and `125bb4046`. Application commit history, branches, remotes, and tracked/uncommitted status cannot be inferred from this export.

## 3. Technology Stack

| Area | Declared or locked stack |
| --- | --- |
| Web UI | Next.js 16.2.9 App Router/Turbopack, React and React DOM 19.2.4, TypeScript 5.9.3, Tailwind and Tailwind PostCSS 4.3.1, Framer Motion 12.40.0, lucide-react 1.18.0 |
| UI playback | Native HTML video on the active lesson pages. Video.js 8.23.8 and `@types/video.js` 7.3.58 support a separate, unreferenced component |
| Express POC | CommonJS, Express 4.22.2 and CORS 2.8.6 in lockfile, local filesystem and JSON |
| LMS API | Java 21 target, Spring Boot 3.4.1, Web, Security, JPA, Validation, Actuator, Maven, JJWT 0.12.6 |
| Persistence | Compose MySQL 8.4 and packaged Connector/J 9.1.0, Flyway 10.20.1 and Hibernate 6.6.4.Final |
| Edge and build | Nginx 1.27 Alpine, Node 20 Alpine frontend, Temurin 21 Alpine JRE backend, Compose named MySQL and cache volumes |
| Offline tools | PowerShell/CMD, Python and browser automation, yt-dlp (declared `2026.03.17` in local upstream source), N_m3u8DL-RE, FFmpeg and rclone tool references |
| Verification host | Windows, Node 26.13.1, npm 11.20.0, JDK 25.0.5.1, Maven 3.9.9 from local wrapper cache, Compose 5.7.1 client |

The source manifests and lockfiles establish dependency intent. The existing Spring JAR was inspected as a generated artifact. The release build ran on a newer host Node than the Dockerfile. See section 14 for lifecycle and security implications.

## 4. Current Architecture

- **Legacy learning path.** Next routes render the home, Japanese directory, creator page, level lists, course sections, and player. Client calls in `lib/api.ts:1–8,59–68` use the unversioned Express contract. Express reads `lessons-import.json` on each catalogue request, derives lesson metadata and a video URL, and serves a local MP4 when one resolves. The active player uses that URL in a native `video` element. No authentication is applied to this path.
- **Spring LMS path.** `NeverlostPlatformApplication.java` loads Boot, Flyway migrations, JPA repositories, the stateless Spring Security chain and startup seeding. Auth, catalogue, stream issuance, progress, and internal validation are separate controllers backed by transaction-scoped services. The dashboard uses stored browser identity at entry and still reads the legacy catalogue.
- **Delivery path.** The native Spring local URL points to the Java dev endpoint, which validates the token and invokes the file resolver. Compose gives Spring an Nginx URL and Nginx reads the shared volume after an internal auth subrequest. There is no call from that subrequest to the file resolver.
- **Offline content.** VideoTools manages acquisition metadata, downloads, validation/retry and batch Drive operations independently from the web request path. Japan Vitta is its own static material browser and downloader. The HTML consumes `materials/data.js` and local relative files. LMS integration for it was not found.

The important deployment choices are captured in `Start-Platform.cmd` lines 1–5, `New folder/VideoTools/Start-App.ps1` lines 48–72, `platform/Start-Platform.ps1` lines 58–144, and `platform/docker-compose.yml`. Code and current configuration take precedence over the aspirational platform guides.

## 5. Mermaid Architecture Diagrams

### Application topology

```mermaid
flowchart LR
    B["Student browser"] --> UI["Next.js app :3000"]
    B -->|"Legacy catalogue and lesson URLs"| E["Express :4000"]
    B -->|"Register and login"| S["Spring Boot :8080"]
    UI -. "Shared public URL selects one API origin" .-> E
    UI -. "Compose sets Spring as that origin" .-> S
    E -. "Required import missing from snapshot" .-> J["Lesson JSON"]
    E --> M["Local MP4 and optional Drive preview URL"]
    S --> DB["MySQL 8.4"]
    S --> C["Java dev file resolver"]
    C --> D["Shared disk cache"]
    C -. "Optional rclone" .-> G["Private Drive origin"]
    B -. "Issued Compose watch URL, backend support only" .-> N["Nginx :8081"]
    N -->|"Internal token validation"| S
    N -->|"Reads existing cached MP4"| D
    VT["VideoTools offline scripts"] -. "Batch upload" .-> G
    JV["Japan Vitta static HTML"] --> JVData["Local materials/data.js and assets"]
```

### Active lesson request and separate Spring stream contract

```mermaid
sequenceDiagram
    actor Student
    participant UI as Next.js lesson page
    participant Express
    participant API as Spring Boot
    participant DB as MySQL
    participant Edge as Nginx or Java dev endpoint
    Student->>UI: Navigate to lesson
    UI->>Express: GET legacy lesson metadata
    Express-->>UI: JSON including videoUrl
    UI->>Express: Browser requests local MP4 when URL is local
    Express-->>UI: File response
    Note over UI,API: Active lesson pages do not call the Spring stream or progress APIs
    Student-->>API: Separate client with JWT calls POST stream issue
    API->>DB: Resolve lesson, enrollment, asset and store audit
    API-->>Student: Watch URL with short-lived stream token
    Student->>Edge: Request MP4, possibly with a Range
    Edge->>API: Nginx auth subrequest or same-process validation
    API->>DB: Resolve token audit and asset path
    API-->>Edge: Relative path or denial
    Edge-->>Student: Existing cache file via Nginx, resolved file via Java
```

### Password sign-in and session handling

```mermaid
sequenceDiagram
    actor Student
    participant Browser as Next login or register page
    participant Spring as Spring auth controller
    participant DB as MySQL
    Student->>Browser: Enter credentials
    Browser->>Spring: POST login or register at configured base URL
    Spring->>DB: Authenticate user or create student and enrollments
    Spring->>DB: Write refresh token hash and audit
    Spring-->>Browser: Access token, refresh token and user
    Browser->>Browser: Store token pair and profile in localStorage
    Browser-->>Student: Navigate to dashboard or requested page
    Note over Browser,Spring: This flow requires a Spring origin. The supplied local setting targets Express
    Student->>Browser: Log out
    Browser->>Browser: Remove local values and navigate to login
```

### Database relationships

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : holds
    USERS ||--o{ ENROLLMENTS : has
    COURSES ||--o{ ENROLLMENTS : grants
    COURSES ||--o{ SECTIONS : contains
    SECTIONS ||--o{ LESSONS : contains
    LESSONS ||--o| VIDEO_ASSETS : references
    USERS ||--o{ LESSON_PROGRESS : records
    LESSONS ||--o{ LESSON_PROGRESS : tracks
    USERS ||--o{ STREAM_TOKEN_AUDIT : requests
    LESSONS ||..o{ STREAM_TOKEN_AUDIT : "logical reference"
    USERS o|..o{ AUDIT_LOGS : "optional logical reference"
```

## 6. Folder Structure and Responsibilities

| Location | Ownership and entry points |
| --- | --- |
| `UI/neverlost-japan/app` | `layout.tsx`, `globals.css` and `page.tsx` establish the UI shell. Nested App Router folders own pages and layouts. No Next API directory or same-origin API proxy was found |
| `UI/neverlost-japan/components` | Home shell, topic and search controls, teacher/creator/cards, level UI, course accordions and native lesson player. Several shared level components live in N1/N3 folders |
| `UI/neverlost-japan/lib` | Legacy types and GET calls in `api.ts`. Local browser persistence, refresh and Bearer helper in `auth.ts` |
| `neverlost-backend` | `server.js` loads catalogue/Drive metadata and serves the POC HTTP routes |
| `platform/backend/src/main` | `config` binds settings and CORS and `security` authenticates and `domain` maps tables and `repository` handles persistence and `service` handles operations, seed and audit and `streaming` resolves cached files and `web` implements HTTP and DTOs |
| `platform` | Compose, Nginx, env placeholders, Spring/Next launcher and guides |
| `New folder/VideoTools` | Separate Windows shell/Python operations, local media outputs, logs and index/manifest metadata. Maintenance commands can change browser processes, local files and remote Drive state. Exclude from application runtime and CI execution |
| `New folder/yt-dlp` | Vendored upstream checkout and its own CI, packaging and test suite |
| `japanvitta` | `index.html`, downloader and generated indexes/archives. Separate static workflow |

The offline video lists contain 923 nonblank, non-comment entries in `videos-n1.txt`, 540 in `videos-n3.txt`, 1,263 in `videos.txt`, and one in `videos-test.txt`. These are list entries. Actual MP4 presence is recorded separately in section 2. Offline scripts use browser automation, media tooling and rclone, and some wrappers reference the absent `neverlost-content/scripts/` tree. They were reviewed statically without running account, browser, download, upload or cleanup actions.

Japan Vitta's `materials/manifest.json` contains 294 rows. All 294 recorded relative local paths resolve to files in the snapshot, and 50 rows include a companion video URL. This was a local file-existence check. URL availability, document integrity and distribution rights remain unverified. The downloader default in `japanvitta/download_materials.py:34,531–542` is 100 workers.

## 7. Feature Implementation Status

| Feature | Current behaviour | Evidence |
| --- | --- | --- |
| Public discovery | Home and Japanese teacher/creator pages. N1, N2 and N3 use the legacy catalogue. N4/N5 and other content cards have no corresponding course routes | Source and successful HTTP smoke checks on selected routes |
| Courses and lessons | N1–N3 level, course slug and lesson ID routes exist. N1 chapter route is a compatibility redirect. Missing import prevents the real catalogue from loading | Runtime, `17 |
| Email/password accounts | Login and registration forms and Spring endpoints exist. Checked-in local URL sends forms to Express, which lacks those routes. Spring-backed sign-in remains unverified | Source and runtime Express 404 |
| Google sign-in | No Google Identity SDK, OAuth route, provider identity model or token verifier found | Source |
| Student dashboard | Browser-side stored-user gating, per-level legacy list and local logout. Authoritative session validation and a progress dashboard are missing | `app/dashboard/page.tsx:12–35,52–69` |
| Playback | Native browser player with a legacy URL. Protected Spring issuance and backend delivery are separate implementations | Source and media playback pending |
| Progress | Spring persists watched seconds and completion. Course/lesson reads project progress. Active player issues no progress commands or resume requests | `ProgressService.java:29–43`, `CourseService.java:54–104`, `LessonPlayer.tsx:18–64` |
| Administration | Seeded administrator and role gate exist. No admin page, catalogue CRUD, enrollment-management endpoints or publishing workflow found | `DataSeedRunner.java:55–71,132–154`, `SecurityConfig.java:38–45` |
| Japan Vitta library | Standalone static materials browser and downloader and separate data files and workflow | `japanvitta/index.html:344–449`, `japanvitta/README.md` |

## 8. Database Architecture

MySQL is used by Spring only. `platform/backend/src/main/resources/application.yml:1–19` configures Flyway, Hibernate validation, and disabled Open Session in View. V1 creates ten InnoDB tables using UTF-8, with numeric identity keys for most catalogue/association tables and `CHAR(36)` user UUIDs. V2 changes `audit_logs.user_id` to nullable `CHAR(36)`. Empty-schema migration, upgrade from any deployed schema, and Flyway checksum compatibility remain pending.

| Table | Key relationships and constraints |
| --- | --- |
| `users` | UUID PK, unique email, password hash, full name, role, status and timestamps |
| `refresh_tokens` | FK to user with cascade delete, unique token hash, expiry and revocation flag |
| `courses` | Unique level + slug, level-code index and sort order. Level is stored on each course row |
| `sections` | FK to course, unique course + external section ID |
| `lessons` | FK to section, unique section + external lesson ID and external-ID index and optional original source URL |
| `video_assets` | Unique FK to lesson, storage path, optional Drive ID, byte size and checksum |
| `enrollments` | FKs to user/course, unique pair, nullable expiry |
| `lesson_progress` | FKs to user/lesson, unique pair, watched seconds, completion and modified time |
| `stream_token_audit` | JWT ID PK, FK to user, logical lesson reference, issue/use/expiry timestamps, IP, expiry index |
| `audit_logs` | Optional logical user reference, action/resource, JSON details, IP and user agent and user and creation-time indexes |

The lesson URL is keyed by level, course slug and external lesson ID, whereas the schema guarantees external-ID uniqueness per section. Duplicated external IDs across sections of one course would make the repository assumption ambiguous. Progress and stream audit use the database lesson PK. `DataSeedRunner` imports catalogue rows and assets from an external JSON file on a fresh catalogue, then enrolls existing students. A nonempty courses table skips import. Admin seeding happens before the course-seeding flag. No real DB rows, backups or migration history were accessed.

## 9. API Inventory

Paths are relative to the corresponding listener. Spring paths follow the controller annotations and security chain. Runtime checks are listed in section 17.

| Server / method and path | Access and purpose |
| --- | --- |
| Express `GET /api/health` | Public. Loads catalogue and returns count or fails when import is absent |
| Express `GET /api/jlpt/:level` | Public. Course summaries built from flat lesson rows |
| Express `GET /api/course/:level/:courseSlug` | Public. Ordered sections and lesson metadata |
| Express `GET /api/lesson/:level/:courseSlug/:lessonId` | Public. Lesson metadata and computed `videoUrl` |
| Express `GET/HEAD /videos/…` | Public. Custom three-segment file handler and static mount and local source fallback. Static middleware specifies one-day cache |
| Spring `POST /api/v1/auth/register` | Public. Creates student, enrolls in existing courses, returns tokens and user |
| Spring `POST /api/v1/auth/login` | Public. Password authentication, tokens and user |
| Spring `POST /api/v1/auth/refresh` | Public transport, validates and rotates refresh token |
| Spring `GET /api/v1/auth/me` | Auth path is permitted by filter chain, controller requires a principal |
| Spring `GET /api/v1/jlpt/{level}` | Bearer auth. Counts and summaries for level |
| Spring `GET /api/v1/courses/{level}/{courseSlug}` | Bearer auth. Course sections, lessons, current-user progress |
| Spring `GET /api/v1/lessons/{level}/{courseSlug}/{lessonId}` | Bearer auth. Lesson details with database ID and progress |
| Spring `POST /api/v1/stream/issue` | Bearer auth and enrollment/role check. Returns expiring watch URL |
| Spring `PUT /api/v1/lessons/{lessonDbId}/progress` | Bearer auth. Updates current user's lesson progress |
| Spring `GET /api/v1/stream/dev/watch` | No access Bearer required. Requires a valid stream token and resolves file for MP4 delivery |
| Spring `GET /internal/stream/validate` | Shared internal header and stream token. Returns path header on success |
| Spring `GET /actuator/health` and `/actuator/info` | Actuator health and info permitted and exposed by configuration |
| Nginx `/watch` | Playback entry point. Uses internal `/auth` and reads from shared volume |
| Nginx `/auth` | Internal-only auth subrequest, proxies to Spring validation |

Express responses and Spring DTOs differ in paths, fields, public access and video handling. No OpenAPI contract generator or generated client is in the snapshot.

## 10. Authentication and Security

Spring registers an email/password identity with BCrypt strength 12, normalizes email, defaults to `STUDENT`, enrolls in existing courses and audits registration and login. `JwtService` issues separate access, refresh and stream tokens, with defaults of 15 minutes, 7 days and 10 minutes. Refresh rows store SHA-256 token hashes, and refresh marks the prior row revoked in its transaction. The JWT filter resolves the user and supplies the principal. `ROLE_ADMIN` passes the stream entitlement check and has the configured admin path gate.

The browser stores access/refresh tokens and user data in `localStorage`. The refresh-and-retry client has no active caller. Logout removes browser values and has no server revocation. Catalogue endpoints require authentication in Spring but are public on Express. Stream issuance checks enrollment existence or admin role. Access review must also cover configured defaults and admin seeding, query token exposure, missing expiry enforcement and legacy file authorization. Findings T03–T06, T09–T13 and T18 document mitigation and evidence. No credentials, token contents, identities or external logs are reproduced here.

## 11. Video Streaming Architecture

| Path | Resolution and current limits |
| --- | --- |
| Express local | Checks LMS asset folder, then per-level download folder. Legacy player uses native MP4 controls and `preload="metadata"`. The import and deployed asset directory are missing, and only four source MP4s exist in the inspected snapshot |
| Express optional Drive | `USE_DRIVE_VIDEOS=true` can return a preview URL from lesson data or a cached map. This is a Drive preview page, and the active component passes it to native MP4 playback. Preview interoperability and access need independent verification and the map is absent |
| Spring issuance | Reads a lesson and asset, checks enrollment/role, writes token audit and returns `/watch?t=…` under Compose. Tokens can be reused until expiry, supporting multiple browser requests. No active UI consumes them |
| Spring Java dev | Checks cache, then tries to copy a local file into cache, then can run whole-file `rclone copyto` on a cold miss. Java advertises MP4 byte ranges and it has a simple parser and copies response bytes in application code |
| Nginx Compose | Calls Spring's internal endpoint for authorization/path and serves an already present file from the shared volume. It does not populate the cache, and the backend container mounts test media into a different directory. The shipped backend image contains only the JRE, JAR and cache directory |
| Offline ingest | PowerShell/shell Drive scripts upload existing MP4s independently. Import and move wrappers reference missing project content tooling. As-built runtime uses storage paths. The nullable `drive_file_id` field alone supplies no playable URL |

There is no runtime adaptive bitrate pipeline, transcode job, captions manifest, CDN, or player token renewal integration in the LMS. MP4 with byte ranges is the current delivery format. The weekly or full-library upload claims in historical notes provide no measurement of private Drive streaming availability.

## 12. Infrastructure and Deployment

| Launch/deployment option | What it configures |
| --- | --- |
| Root `Start-App.cmd` and `Start-Platform.cmd` | Identical commands that call the VideoTools Windows launcher. It targets Express 4000 and Next dev 3000, stops pre-existing listeners on its target ports, may install npm dependencies and rewrites `.env.local` |
| `platform/Start-Platform.ps1` | Separate local developer script. Selects Java, can start Docker MySQL, runs Maven with tests skipped, sets UI base to Spring 8080, starts API and Next dev. It also stops pre-existing target listeners |
| `platform/docker-compose.yml` | MySQL 3306, Spring 8080, Nginx 8081 and Next 3000. Publishes host ports, mounts missing content, mounts an rclone config directory and shares cache. Backend Dockerfile expects a JAR already under `target/`. Frontend builds its standalone output during image creation |
| Existing deployment guides | Describe VPS, optional Vercel, fronting TLS and Drive backups. The snapshot supplies no live deployment identifiers, TLS config, application CI or operational evidence |

Local `.env.local` selects port 4000. Compose's public API build arg defaults to 8080 and is compiled into the browser bundle. A remote browser would resolve a literal localhost value against its own machine. `.env.example` documents DB/admin-adjacent runtime configuration via application YAML, JWT keys and TTL defaults, internal auth, allowed origins, stream origin and rclone toggle. It provides no deployed account evidence. No Docker ignore file was discovered in the two build contexts. Next's existing `.next` occupies about 618 MB, and `COPY . .` can include local configuration/generated output in the builder context.

## 13. Code Quality Assessment

The Spring package structure is legible and the compile includes all 50 Java files. DTOs, repositories and transactional services provide usable boundaries. The key design problem is two incompatible public contracts sharing an endpoint setting. Incremental additions exist on both sides without an end-to-end contract or test that keeps them aligned.

- **Imports and dependency cycles.** A static scan of 58 first-party TS/TSX modules under `app`, `components` and `lib` resolved 68 local import edges, with zero unresolved local imports and zero cycles in that graph. The frontend compile and type check passed. The Java top-level package flow is controller → service → repository and domain, with cross-layer references such as services consuming web DTOs and security principals. No Spring bean dependency cycle was observed before the intentionally refused DB connection. An exhaustive dynamic graph covering all third-party modules and operational scripts was outside this check.
- **Duplication.** `components/japanese/jlpt-n1/BottomNav.tsx` and its `chapter/BottomNav.tsx` counterpart have identical file hashes. The various level route pages repeat wrappers around shared layouts and components. Search/filter/header logic is spread across level-specific siblings. The root launchers also have identical hashes.
- **Unused or compatibility code.** Static importer scan found no references to `components/video/VideoJsPlayer.tsx`, `components/japanese/jlpt-n1/LessonCard.tsx`, `components/japanese/jlpt-n1/chapter/ChapterAccordion.tsx`, or `components/japanese/jlpt-n1/chapter/CourseHeroCard.tsx`. `authFetch` and `CourseService.lessonsForCourse` have no call sites in the first-party application. The old N1 chapter route still serves a redirect, so it may support old bookmarks. Validate link usage before removing it.
- **Error handling.** Express's missing import causes framework-level 500s including the health route. Spring maps validation and `IllegalArgumentException` broadly to 400, with catalogue misses and entitlement failures sharing that mapping. A route-specific status and stable error schema would let the UI distinguish login, absent content, expiry and server errors.
- **Dependencies.** Package-lock versions and Maven build output are the baseline. npm's production-dependency scan flagged both lockfiles. Node 20 has reached end of life and Spring Boot 3.4.x has reached end of open-source support. Next 16.2.9 is behind published fixes. Track package exposure separately from advisory presence. [Node end of life](https://nodejs.org/en/about/eol) · [Spring Boot 3.4 end of support](https://spring.io/blog/2025/12/18/spring-boot-3-4-13-available-now/) · [Next.js advisories](https://github.com/vercel/next.js/security/advisories)
- **Documentation and code ownership.** The UI README is mostly starter guidance. The Express README relies on a missing content tree. Platform guides describe a path-based watch token while the current code uses a query parameter, and describe a functioning Drive-backed cache that Compose does not wire on misses. Upstream yt-dlp has its own Git, CI and tests. Those do not establish LMS release history or coverage.

## 14. Technical Debt Register

**Severity rubric:** CRITICAL means a release blocker with an observed inability to build/operate or a major trust-boundary defect. HIGH covers a major capability loss, meaningful security exposure or unverified delivery prerequisite. MEDIUM covers correctness or operational debt with a narrower failure mode. LOW covers maintainability and duplication. Severity reflects system impact. Vendor advisory severities are reported separately.

Path aliases used in this register. `UI` = `UI/neverlost-japan`. `J` = `platform/backend/src/main/java/com/neverlost/platform`. All line numbers refer to the supplied snapshot. **Runtime** is measured behaviour. **Source** records a static finding. **Mixed** combines both.

| ID / severity | Evidence and location | Impact | Recommended correction |
| --- | --- | --- | --- |
| T01 **CRITICAL** | **Runtime.** `UI/app/login/page.tsx:4,11–13` calls `useSearchParams` without a Suspense boundary. `UI/Dockerfile:7–8` builds it. Production prerender exits 1 | No clean Next production artifact or frontend image | Put the search-param reader under Suspense or use a supported server-driven approach. Gate the release on a clean build |
| T02 **CRITICAL** | **Mixed.** `UI/lib/api.ts:1–8,59–68` and `UI/lib/auth.ts:1,65–80` point incompatible APIs through `NEXT_PUBLIC_API_URL`. Compare `UI/app/login/page.tsx:8,24`, `J/web/CourseController.java:13–41`, `New folder/VideoTools/Start-App.ps1:65–72` and `platform/docker-compose.yml:65–77` | Legacy mode routes credentials to an API without auth. Spring mode cannot satisfy the UI catalogue contract | Choose a canonical contract. Move UI reads and playback to the same authenticated API and add end-to-end route contract tests |
| T03 **CRITICAL** | **Source.** `neverlost-backend/server.js:22,37–58,93–108` exposes legacy media without identity/entitlement checks and resolves URL-supplied path components without a trusted-root containment check | Public access to lesson media and potential unintended local file disclosure in deployments running the custom handler | Remove legacy media from public exposure. Resolve asset IDs from trusted data and enforce storage-root containment and per-lesson authorization |
| T04 **CRITICAL** | **Source.** `platform/backend/src/main/resources/application.yml:5–8,25–45,55–58` and `platform/docker-compose.yml:4–14,28–44` include development fallback settings. `J/service/DataSeedRunner.java:55–57,132–141` seeds an admin before the catalogue guard | Unsafe defaults can grant privileged access or undermine signature trust when carried into a public environment | Require unique unlogged secrets at startup, separate controlled admin bootstrap, bind database/internal services privately and rotate any values previously exposed |
| T05 **HIGH** | **Source.** `J/service/StreamService.java:62–98,101–138` uses enrollment existence while ignoring expiry. Token validation checks expiry and audit identity and does not recheck current access. `J/security/JwtAuthenticationFilter.java:39–51` and `J/service/AuthService.java:84–98` do not explicitly reject disabled users during token-based handling | Disabled accounts or ended entitlements may retain access or renew credentials according to path | Enforce current account status and entitlement expiry consistently. Define and test disable and revocation latency |
| T06 **HIGH** | **Source.** `UI/lib/auth.ts:17–62` persists access/refresh tokens in JS-readable storage. `UI/app/dashboard/page.tsx:17–36` gates on cached user and clears values on logout | Browser script compromise could expose persistent session credentials. Logout leaves server-side refresh credentials active | Introduce an authoritative session flow, secure cookie strategy with CSRF protection or an equivalent approved design, and server-side revocation |
| T07 **HIGH** | **Mixed.** `neverlost-backend/server.js:8–11,60–63,226–228`, `J/service/DataSeedRunner.java:55–68` and `platform/docker-compose.yml:38–50` require absent content. Import/move wrappers reference missing scripts | Legacy catalogue and health return 500. Spring can have an empty catalogue on a clean DB | Add a versioned, rights-cleared fixture and a supported import path, validate schema and report readiness separately from liveness |
| T08 **HIGH** | **Source.** `platform/nginx/conf.d/stream.conf:16–37`, `J/web/InternalStreamController.java:20–35`, `J/streaming/VideoCacheService.java:24–45` and `platform/backend/Dockerfile:1–6`. Nginx receives a path without populating cache. The mounted conf uses an environment placeholder with no supplied rendering step for that file. Backend image omits rclone | Cold playback misses can fail, and Nginx startup/auth itself requires container validation | Prove a complete allow/resolve/serve flow, explicit config rendering and authenticated origin integration. Validate with `nginx -t` and cache-hit/miss Range tests in isolated staging |
| T09 **HIGH** | **Source.** `J/service/StreamService.java:38,63–67,140–145` uses a per-process increment-only counter, including failed issues, with a default of 60. `J/security/SecurityConfig.java:38–46` supplies no login/register throttling. `J/web/AuthController.java:45–48` trusts a forwarded address without a trusted-proxy check | Users can be locked out of stream issuance until process restart. Auth endpoints and audit attribution lack reliable controls | Use time-bounded rate limits, appropriate 429s, separate auth and media budgets, trusted ingress header handling and bounded memory |
| T10 **HIGH** | **Source.** `J/service/StreamService.java:82–98,101–129` puts a reusable bearer token in the watch URL. `platform/nginx/nginx.conf:1–15` has no redacted access log configuration | Valid credential can persist in infrastructure logs or be shared. Later seek requests can fail after the 10-minute expiry | Prefer a secure playback session or redact credentials consistently. Define renewal and verify seek after expiry without creating a public URL |
| T11 **HIGH** | **Source.** `UI/package.json:10–25`, both npm locks, `UI/Dockerfile:1,10` and `platform/backend/pom.xml:6–11`. npm reported critical package advisories. Node 20 and Boot 3.4 are out of open-source support | Unsupported runtime and package exposure risk. Advisory presence does not establish exploitable use | Update to supported lines, triage advisories against enabled features, pin rebuilt artifacts and institute CI scanning |
| T12 **HIGH** | **Source.** `J/web/StreamController.java:32–43`, `J/service/ProgressService.java:29–43` and `J/web/dto/StreamDtos.java:18–21` accept client progress for any existing lesson. Update overwrites progress and completion, without an entitlement check or duration bound | Unreliable completion and resume state. Concurrent first writes may hit unique-key conflicts and stale clients can overwrite newer state | Centralize lesson permission and progress rules, validate against known duration, use atomic monotonic merges and test races |
| T13 **HIGH** | **Source.** `J/service/AuthService.java:84–108` uses read-then-revoke refresh rotation. `UI/lib/auth.ts:49–80` can trigger uncoordinated concurrent refreshes if adopted | Refresh races can leave multiple valid successors or cause valid browser state to be cleared | Make rotation single-use atomically and share in-flight refresh per session. Add replay, concurrency and logout tests |
| T14 **HIGH** | **Source.** `UI/components/japanese/jlpt-n3/LessonPlayer.tsx:18–64` never calls stream issue or progress. No Google OIDC code, Google subject linkage, admin CRUD, or enrollment workflows were found | Beta workflows are incomplete even with a fixed build | Integrate authenticated playback and resume, add Google identity and enforce administrator operations server-side |
| T15 **MEDIUM** | **Source.** `J/service/CourseService.java:38–63,109–120` uses per-course counts, per-section lesson queries and `progressRepository.findAll()` followed by user filtering. `neverlost-backend/server.js:25–33,60–63` scans local state synchronously | DB and event-loop work grows with the entire catalogue or progress history | Query scoped progress in SQL, use aggregate catalogue queries, and remove request-path sync I/O when retiring Express |
| T16 **MEDIUM** | **Source.** `J/web/DevStreamController.java:41–83` manually parses ranges, has no standard 416 flow for unsatisfiable ranges and does not close the input on full-file copy. `J/streaming/VideoCacheService.java:24–113` performs synchronous cold fetch, has no wait timeout, retains locks, and scans/evicts a limited batch | Seek anomalies, open file handles, slow cold starts and cache growth under sustained use | Delegate HTTP ranges to a tested media server. Use atomic verified cache writes, bounded fetch/lock lifecycle and quota-aware eviction |
| T17 **MEDIUM** | **Source.** `platform/backend/src/main/resources/db/migration/V1__init_schema.sql:50–62,100–109` and `J/repository/LessonRepository.java:14–24` differ on lesson identity granularity. Seed skips a nonempty catalogue at `J/service/DataSeedRunner.java:55–67` | Duplicate external IDs can break lookup and imports cannot safely update data | Make uniqueness match the API key or include section identity. Add repeatable import/reconciliation and explicit audit lifecycle policy |
| T18 **MEDIUM** | **Source.** `J/security/SecurityConfig.java:38–45` permits the auth namespace including `me`, while `J/web/AuthController.java:40–43` and `J/service/AuthService.java:116–120` assume a principal. `UI/app/login/page.tsx:11–13,32` uses an unvalidated return target | Errors for anonymous identity requests and unsafe post-auth navigation handling | Require authentication for `me`, return stable 401/403 and accept only validated application-relative return targets |
| T19 **MEDIUM** | **Mixed.** `platform/docker-compose.yml:1–75` publishes DB/backend ports and uses an image built from an existing JAR. `UI/Dockerfile:7–8` copies a large local tree. `Start-Platform.cmd:1–5` calls the legacy script | Manual release drift, stale artifact risk, broad exposure and unnecessary build-context size | Produce the JAR in reproducible CI, add build-context excludes and use one documented startup path with private network bindings |
| T20 **MEDIUM** | **Source.** `japanvitta/index.html:371–425` builds HTML with generated metadata and link values. `New folder/VideoTools/scripts/requirements.txt` uses minimum versions, and content tools operate on external accounts/assets | Untrusted imported metadata and accidental exposure of downloaded material, logs or browser state if packaged with release | Keep offline tools/assets outside deploy contexts, render via safe DOM APIs, validate links, pin tool versions and establish provenance and use rights before redistribution |
| T21 **MEDIUM** | **Mixed.** `UI/package.json:5–9` and `neverlost-backend/package.json:6–9` define no tests, Spring has testing libraries but zero tests, and the project has no release CI | Build and architecture defects reach handoff without detection | Gate releases on build, auth/entitlement/progress contracts, import validation and browser playback tests |
| T22 **LOW** | **Source.** `UI/components/japanese/jlpt-n1/BottomNav.tsx` and `UI/components/japanese/jlpt-n1/chapter/BottomNav.tsx` are identical. Four components have no static importers. `UI/app/japanese/nihongo-mori` duplicates level route structure | Updates can drift and control ownership is hard to locate | Move shared shells into shared components when changing the routes. Confirm unused candidates before removal |

## 15. Performance and Scalability

Assume constant **2–4 Mb/s per MP4** for **30 minutes per student**, excluding transport overhead, player retries and seeks. Decimal units apply to transfer figures. These are models, since the snapshot lacks confirmed media bitrate distributions, audience patterns and host characteristics.

| Model | 2 Mb/s | 4 Mb/s |
| --- | ---: | ---: |
| One 30-minute playback | 0.45 GB | 0.90 GB |
| 100 concurrent viewers, sustained viewer-side throughput | 200 Mb/s | 400 Mb/s |
| 100 students each watching 30 min/day | 45 GB/day | 90 GB/day |
| 30 days at that daily rate | 1.35 TB | 2.70 TB |
| 100 distinct cold 30-minute titles fetched in full | 45 GB origin activity | 90 GB origin activity |

Warm caching can cut Drive requests when students watch the same title, while viewer-facing egress stays approximately constant. At 2–4 Mb/s, the default 100 GiB cache can hold roughly 119–238 thirty-minute titles before overhead and safety margin, assuming eviction functions and the host has that disk. Drive-origin traffic for cold starts depends on distinct file requests, full file size and retries. For a 30-minute asset at 2 Mb/s, a full 0.45 GB cold fetch takes at least 36 seconds on a dedicated 100 Mb/s origin link. Cold fill and 100 simultaneous downloads can contend for both disk and network. The per-process Java lock only coalesces identical storage paths.

For a future controlled load test, **100 progress writes every 30 s average 3.3 write requests/s**. If a playback pattern makes one protected Range request every 10 s per viewer, that is **10 Nginx auth validations/s**, each currently involving token audit and asset lookups. Startup and seeker bursts can be higher. These cadences are workload assumptions. Treat the current IP limit (20 requests/s plus burst 40) as a configuration to exercise under grouped NAT traffic. Separately measure login bursts because BCrypt, the database pool and per-account throttling govern login capacity. Track query counts, pool queue, JVM memory, edge throughput, disk utilization, latency percentiles, cold start time, failure rate and bytes served.

## 16. Beta Readiness Assessment

| Requirement | Disposition and acceptance evidence needed |
| --- | --- |
| 100 daily active students | **Unproven.** Release a reproducible authenticated stack, establish content and operation rights, and measure realistic catalogue, sign-in and progress workloads on the chosen host |
| 100 simultaneous video viewers | **Unproven.** Demonstrate warm and cold scenarios with 100 concurrent virtual viewers against an owned test origin using authorized fixtures. Use staggered starts, same-title and mixed-title sessions, Range requests, seeks, retries and expiry |
| Google Drive delivery | **Partially implemented.** An optional legacy preview URL and Java-origin integration exist. Verify the selected rclone config, effective quotas and private-file access, with bounded single-file smoke testing after authorization |
| Google authentication | **Absent.** Verify consent status, authorized origins/redirects, server validation of identity and durable account linkage using the Google subject. Keep student sign-in separate from Drive service credentials. [Google Identity setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) · [OAuth app states](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview) |
| Course management | **Absent as an admin workflow.** Prove role-protected create/edit/publish, enrollment management, reconciliation and a recoverable import |
| Student progress | **Backend present, UI absent.** Prove resume and completion with two sessions, offline/retry conditions and role/entitlement enforcement |
| Zero additional infrastructure cost | **Unproven.** No named free deployment with verified capacity or egress exists. Establish existing compute, storage, bandwidth, domain/TLS and backups with measured limits and cost caps before committing |
| Secure video access | **Blocked.** Retire public legacy delivery, fix default credentials and expiry/revocation, and verify valid sessions across cold and warm delivery |
| Mobile and desktop browsers | **Design intent only.** Verify iOS Safari, Android Chrome, desktop Chrome/Edge/Firefox and macOS Safari for codec playback, seeking, inline/fullscreen, keyboard, background/resume and expiry behaviour |

**Drive operating constraints.** A personal Google account includes up to 15 GB shared across Drive, Gmail and Photos, roughly 16–33 of the model's 30-minute assets with the full allowance available. Google's published Workspace upload/copy limit is 750 GB per day per user and its max individual upload is 5 TB, subject to account storage. The Drive API Standard Tier documentation lists 1,000,000 quota units per project per minute, 325,000 per user/project per minute, and an announced 1 TiB per project/day egress quota described as unenforced when reviewed. The same source describes 2027 policy transitions. File content reads use a different quota weight from metadata reads, and Drive can return 403 or 429. Confirm the actual Cloud project, upload identity, account capacity, client method and retry telemetry before using any quota in a commitment. Drive UI playback has separate processing and viewer limits. These public limits confer no simultaneous-video capacity assurance. [Google storage](https://support.google.com/drive/answer/6374270) · [Drive API quotas and transitions](https://developers.google.com/workspace/drive/api/guides/quotas) · [Drive playback limits](https://support.google.com/drive/answer/2423694/store-and-play-video-in-google-drive-computer?hl=en-GB)

**Verification gates.** First verify a private test origin, synthetic data and a known-good MP4 with the application and browser. Next use a local mock Drive origin for cold misses, auth failures, throttling, timeouts and eviction. Take load to 100 only on infrastructure authorized for that exercise. Suggested starting acceptance criteria for the beta are at least 99% successful synthetic stream starts, p95 under 3 s on warm cache, and p95 catalogue API under 500 ms at the agreed workload. Set a separate cold-start budget after measurement. No external load test was run in this audit.

## 17. Build and Test Results

All app installs, build outputs, logs and synthetic fixtures were staged outside the project. Running the supplied Windows launchers directly would have changed local environment files or stopped existing listeners, so the constituent processes were tested independently.

### Frontend build and development routes

| Check | Observed result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Exit 0, 70 packages. npm warned that the sharp install script lacked an explicit allowScripts entry |
| `npm run build` | Exit 1. Next compiled successfully and finished TypeScript. Static generation then failed on `/login` because `useSearchParams()` lacked a Suspense boundary. [Next.js error documentation](https://nextjs.org/docs/messages/missing-suspense-with-csr-bailout) |
| Next dev HTTP smoke | GET `/`, `/login`, `/register`, `/dashboard`, `/japanese`, `/japanese/nihongo-mori` and `/japanese/nihongo-mori/jlpt-n2/demo/lesson/1` returned 200. A nonexistent route returned 404. These HTTP checks establish route shells. Browser hydration, user interaction and actual playback were outside this smoke test |

### Express startup and API

| Check | Observed result |
| --- | --- |
| `npm ci --no-audit --no-fund` and `node --check server.js` | Exit 0 on both and 70 packages installed |
| Express startup and requested routes without content import | Started. `/api/health`, `/api/jlpt/N3`, a test course route and a test lesson route returned 500. POST `/api/v1/auth/login` returned 404 |
| Express catalogue with one synthetic row | Level, matching course and matching lesson returned 200. A missing lesson returned 404. Fixture had no media and was confined to isolated staging |

### Spring, database and Compose

| Check | Observed result |
| --- | --- |
| `mvn -o -B test package` | Initial offline attempt exited 1 because Maven Central artifacts required by the POM were unavailable offline |
| `mvn -B -ntp test package` with a temporary Maven repository | Exit 0. Compiled 50 Java sources for release 21, packaged the executable JAR and reported no test sources and no tests to run |
| Local Spring startup with deliberately closed loopback JDBC endpoint | Tomcat initialized, Flyway reported a refused MySQL connection and startup exited 1. The supplied and freshly built JARs both reached DB initialization. This exercised only the deliberately closed loopback target |
| `docker compose --env-file platform/.env.example -f platform/docker-compose.yml config --quiet` | Exit 0. Compose parsed the model. Docker's Linux engine named pipe was unavailable, so no stack, Nginx syntax test or disposable MySQL container ran. Port 3306 was closed on local loopback |
| Spring API status and DB persistence | Pending. No reachable disposable MySQL instance was available. Authentication, migrations, enrollment, progress writes, protected bytes and integrated playback remain unverified |

### Static checks and dependency advisories

| Check | Observed result |
| --- | --- |
| First-party PowerShell parser | 30 scripts parsed, zero syntax errors |
| Python AST | All 18 first-party Python files in VideoTools and Japan Vitta parsed. Import/runtime dependencies and operational actions were not exercised |
| `npm audit --omit=dev` | Frontend exit 1, 7 package findings by severity (1 critical, 5 high, 1 moderate). Listed packages were `next`, `@xmldom/xmldom`, `nanoid`, `postcss`, `sharp`, `source-map-js` and `baseline-browser-mapping`. Express exit 1, 3 (1 critical, 1 high, 1 moderate), listed as `proxy-addr`, `body-parser` and `qs`. Registry-reported package findings are point-in-time and application reachability was not proven |
| Existing test suites | LMS Java test phase ran zero tests. The two npm manifests define no test scripts. Upstream yt-dlp tests and media-tool scripts that contact external services were inventoried and were not run |

## 18. Keep, Refactor, Replace, or Remove Recommendations

| Decision | Area | Condition |
| --- | --- | --- |
| Keep | Next route shell, learning navigation and core catalogue entities | Keep working design and routes while consolidating data ownership |
| Keep | Spring service, DTO and repository separation, Flyway migrations and relational progress model | Validate empty/upgrade migrations, standardize errors and close access gaps before production |
| Refactor | API client, login/session, course and lesson UI | Use one canonical API with authorization, typed responses, token/session renewal and progress |
| Refactor | Course import and asset workflow | Version the schema and rights-cleared fixtures. Make refresh and updates reproducible with validation and idempotency |
| Replace | Public Express file delivery and in-app Java byte serving for beta deployment | Prove an authorized cache/origin path with correct byte ranges. Retain Java/Express only as development aids while needed |
| Replace | Weak/default bootstrap and browser-only logout | Require controlled admin bootstrap and lifecycle-managed sessions |
| Remove from release inputs | Vendored developer tooling, logs, download archives and build outputs | Keep them in approved storage if their provenance and ongoing use justify retention. Ensure build and deployment contexts exclude them |
| Remove after use check | Unreferenced player/components, duplicate nav copies, superseded root launcher | Confirm references, bookmarks and deployment dependencies before removal |

## 19. Missing Information and Blockers

- **Source provenance.** Obtain the real application repository, branch, commit and development history. The sole local Git checkout belongs to yt-dlp.
- **Course source of truth.** Supply the validated import, its missing generator, and authorized fixture assets. The expected `neverlost-content/lessons-import.json`, `drive-video-map.json`, `test-videos/` and scripts are absent. Confirm catalog coverage and media availability by level, asset checksums, codecs and licensing.
- **Runtime and data.** Identify a disposable MySQL 8.4 environment for migration and integration verification, with clean fixtures and a sanitized upgrade baseline if applicable. Record which deployment, DB schema and Compose profiles are actually in use.
- **Drive and identity.** Confirm OAuth client/application state, private Drive permissions, current storage, quota tier and rclone runtime. No live accounts, token files, Drive assets, project dashboards or production database rows were inspected.
- **Operations.** No observed production network, billing, host/volume sizing, dashboard, TLS, error budget or backup-and-restore records. These determine whether zero additional cost is feasible.
- **Browser and media testing.** Actual Range behaviour, protected cache misses, authenticated browser journeys, mobile playback and external service behaviour remain pending. No full live transitive Java/container advisory scan was performed.

## 20. Recommended Development Roadmap

1. **Recover reproducibility.** Restore application Git provenance, supply a minimal synthetic content import and owned media fixture, fix the login prerender failure and put the Java and Next production builds under CI. Verify a clean MySQL migration and repeatable startup.
2. **Consolidate the student path.** Select Spring as the proposed authority for accounts, catalogue, entitlements and progress. Agree the public API contract and the mapping between external and database IDs. Route the UI through it and remove public access to the legacy media server.
3. **Close the authentication and data gaps.** Implement controlled admin bootstrap, current entitlement checks, robust session revocation and rate limiting. Add Google sign-in, administrator publishing/enrollment and progress resume. Cover negative permissions, expiry and concurrent operations in integration tests.
4. **Prove media delivery.** Use rights-cleared fixtures, verified private origin credentials, bounded cache fill and correct range serving. Make logs credential-safe. Test cold/warm files, expiry, seeks, fallback and browser playback before inviting students.
5. **Prove capacity and cost.** Set the actual bitrate, session-length distribution and acceptance thresholds. Measure app/DB and owned media paths with realistic mixed traffic, verify account and egress costs, and expand access after the build, security, billing and operational gates pass.

## 21. Final System Health Score out of 100

The score is an audit judgment about readiness of the supplied snapshot, weighted by beta impact. Each category earns credit for demonstrated capability and usable source foundations. Failed, absent and unverified capabilities reduce the credit. The score carries no reliability or capacity guarantee.

| Category | Weight | Earned | Basis |
| --- | ---: | ---: | --- |
| Architecture and contract cohesion | 20 | 8 | Clear Spring boundaries and real routes. The two APIs are incompatible through the shared origin |
| Build and release repeatability | 15 | 7 | Spring package and Compose parse succeeded. The Next production build failed and integrated startup is unverified |
| Security and privacy | 20 | 6 | Password hashing and token primitives exist. Default settings and media authorization block release |
| Data model and LMS features | 15 | 7 | Usable schema and backend read/progress code. Source imports, Google login and administration are missing |
| Playback and scalability | 15 | 4 | Native player and token/cache components exist. Secure playback, cost and capacity remain unverified |
| Tests and operations | 15 | 4 | Isolated checks are repeatable. LMS automated coverage, verified observability and release CI are missing |
| **Total** | **100** | **36** | **Hold external beta** |

## 22. Audit Coverage and Supporting Evidence

- **Application coverage.** Reviewed entry points, first-party modules, route declarations, dependency manifests, security rules, SQL schema, Compose/Docker/Nginx, local scripts, hidden settings by key or local destination, and available docs. The static graph and fresh builds provide additional import and compile evidence. Package distributions, generated files, downloaded binaries, caches, logs, upstream vendor internals and large assets were classified by filename, location, extension and filesystem size. Private logs and manifest URLs were excluded from excerpts.
- **Evidence boundary.** Project source and generated artifacts, dependencies and vendor histories are distinct evidence. `.next` shows local generation happened sometime, while the isolated build measures the supplied sources. The existing JAR is not a release record. The historical media counts and target VPS topology are documentation claims.
- **Inventory replication.** The snapshot-relative forward-slash paths were sorted using Python's default string order, joined with LF and no terminal newline, and SHA-256 hashed over UTF-8. The resulting path digest is `f691be00ab30c555c18b5ba536b62105877efef0efb9fe92b7a627a33075606a`. This identifies the path list and does not attest to individual file content. Run this read-only recurrence from the workspace root to include hidden/generated entries and exclude this audit file.

```python
from hashlib import sha256
from os import walk
from pathlib import Path

root = Path.cwd()
paths = sorted(
    (Path(directory) / name).relative_to(root).as_posix()
    for directory, _, names in walk(root)
    for name in names
    if Path(directory) != root or name != "CURRENT_SYSTEM_MASTER_AUDIT.md"
)
print(len(paths), sum((root / path).stat().st_size for path in paths))
print(sha256("\n".join(paths).encode("utf-8")).hexdigest())
```

### Individually enumerated first-party files

The list includes source, docs, app assets, configs, launch scripts, and first-party metadata. Operational logs, downloaded media/documents, vendor internals, compiled output and bytecode caches are covered by the scoped inventory table. Entries are workspace-relative.

Inventory lists 272 files by directory outside the bulk categories above.

- `New folder/VideoTools` — `Check-Upload-GDrive.cmd`, `Check-Upload-GDrive.ps1`, `Download-NihongoVideos.ps1`, `Download-WithYtDlp.ps1`, `Export-Cookies-Help.txt`, `Fix-And-Upload-GDrive.cmd`, `Fix-And-Upload-GDrive.ps1`, `Free-Storage.cmd`, `Free-Storage.ps1`, `Import-All-Levels.cmd`, `Move-Videos.cmd`, `Overnight-N1.ps1`, `Overnight-N2.ps1`, `Overnight-N3.ps1`, `README-SINHALA.md`, `README.md`, `Reconnect-GDrive.cmd`, `Reconnect-GDrive.ps1`, `Retry-Failed-N1.ps1`, `Retry-Failed-N3.ps1`, `Retry-Failed.ps1`, `Retry-N1-Complete.ps1`, `Retry-N1-Missing.ps1`, `Retry-N3-Complete.ps1`, `Run-All-N1.ps1`, `Run-All-N2.ps1`, `Run-All-N3.ps1`, `Run-All.ps1`, `Scrape-Kanji-Titles.ps1`, `Scrape-N1-All.ps1`, `Start-App.cmd`, `Start-App.ps1`, `Start-Upload-GDrive-Worker.ps1`, `Start-Upload-GDrive.cmd`, `Start-Upload-GDrive.ps1`, `Stop-Upload-GDrive.cmd`, `Stop-Upload-GDrive.ps1`, `Switch-GDrive-Account.cmd`, `Switch-GDrive-Account.ps1`, `Test-Manifest.ps1`, `Until-Complete-N3.ps1`, `Upload-Videos-GDrive.cmd`, `Upload-Videos-GDrive.ps1`, `course-structure-n3-kanji.json`, `kanji-titles-n3.json`, `last.md`, `missing-n1-audit.json`, `missing-n3-audit.json`, `upload-videos-gdrive.sh`, `videos-n1.txt`, `videos-n3.txt`, `videos-test.txt`, `videos.txt`, `videos.txt.example`.
- `New folder/VideoTools/scripts` — `_probe_api.py`, `_probe_lesson_titles.py`, `audit_missing_video.py`, `browser_download.py`, `check_status.py`, `chrome_util.py`, `collect_m3u8_urls.py`, `discover_n2.py`, `dump_course_structure.py`, `inspect_lesson.py`, `list_n2_courses.py`, `m3u8_capture.py`, `probe_course_click.py`, `requirements.txt`, `retry_failed.py`, `retry_site_missing.py`, `scrape_kanji_titles.py`, `scrape_level_courses.py`.
- `Workspace root` — `Start-App.cmd`, `Start-Platform.cmd`.
- `UI` — `ChatGPT Image Jun 15, 2026, 11_30_18 PM.png`, `ChatGPT Image Jun 17, 2026, 01_14_44 AM.png`, `ChatGPT Image Jun 17, 2026, 01_49_00 AM.png`, `ChatGPT Image Jun 17, 2026, 02_09_50 AM.png`, `ChatGPT Image Jun 17, 2026, 02_38_00 AM.png`, `ChatGPT Image May 6, 2026, 01_59_26 AM.png`, `ChatGPT Image May 8, 2026, 12_45_58 PM.png`.
- `UI/neverlost-japan` — `.env.local`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `Dockerfile`, `README.md`, `next-env.d.ts`, `next.config.ts`, `package-lock.json`, `package.json`, `postcss.config.mjs`, `tsconfig.json`, `tsconfig.tsbuildinfo`.
- `UI/neverlost-japan/app/dashboard` — `page.tsx`.
- `UI/neverlost-japan/app` — `favicon.ico`, `globals.css`, `layout.tsx`, `page.tsx`.
- `UI/neverlost-japan/app/japanese` — `layout.tsx`, `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n1/[courseSlug]/lesson/[lessonId]` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n1/[courseSlug]` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n1/chapter/[id]` — `layout.tsx`, `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n1` — `layout.tsx`, `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n2/[courseSlug]/lesson/[lessonId]` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n2/[courseSlug]` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n2` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n3/[courseSlug]/lesson/[lessonId]` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n3/[courseSlug]` — `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori/jlpt-n3` — `layout.tsx`, `page.tsx`.
- `UI/neverlost-japan/app/japanese/nihongo-mori` — `layout.tsx`, `page.tsx`.
- `UI/neverlost-japan/app/login` — `page.tsx`.
- `UI/neverlost-japan/app/register` — `page.tsx`.
- `UI/neverlost-japan/components` — `BottomNav.tsx`, `CategorySection.tsx`, `Header.tsx`, `HeroSection.tsx`, `PopularTopics.tsx`, `SearchBar.tsx`, `TrendingVideos.tsx`.
- `UI/neverlost-japan/components/japanese` — `ContinueLearning.tsx`, `FilterChips.tsx`, `JapaneseHero.tsx`, `SearchBar.tsx`, `TeacherCard.tsx`.
- `UI/neverlost-japan/components/japanese/jlpt-n1` — `BottomNav.tsx`, `CourseHero.tsx`, `JLPTHeader.tsx`, `LessonCard.tsx`, `LessonFilter.tsx`, `SearchBar.tsx`.
- `UI/neverlost-japan/components/japanese/jlpt-n1/chapter` — `BottomNav.tsx`, `ChapterAccordion.tsx`, `ChapterHeader.tsx`, `CourseHeroCard.tsx`, `LessonVideoCard.tsx`.
- `UI/neverlost-japan/components/japanese/jlpt-n3` — `ChapterAccordion.tsx`, `CourseHero.tsx`, `CourseHeroCard.tsx`, `LessonCard.tsx`, `LessonPlayer.tsx`.
- `UI/neverlost-japan/components/japanese/nihongo-mori` — `CourseCard.tsx`, `CreatorHeader.tsx`, `CreatorHeroCard.tsx`, `FilterChips.tsx`, `SearchBar.tsx`.
- `UI/neverlost-japan/components/video` — `VideoJsPlayer.tsx`.
- `UI/neverlost-japan/lib` — `api.ts`, `auth.ts`.
- `UI/neverlost-japan/public` — `file.svg`, `globe.svg`, `manifest.json`, `next.svg`, `vercel.svg`, `window.svg`.
- `UI/neverlost-japan/public/images` — `Driving.png`, `Japanese.png`, `Visa.png`, `hero-bg.png`, `icon_driving.png`, `icon_japanese.png`, `icon_jobs.png`, `icon_life.png`, `icon_schools.png`, `icon_visa.png`, `job.png`, `life.png`, `logo.png`, `school.png`, `topic-apartment.jpg`, `topic-driving.jpg`, `topic-jobs.jpg`, `topic-visa.jpg`, `video-driving.jpg`, `video-pr.jpg`, `video-senmon.jpg`.
- `UI/neverlost-japan/public/images/japanese` — `hero-bg.png`, `lesson-daily-phrases.png`, `lesson-hiragana.png`, `lesson-kanji-starter.png`, `lesson-n5-grammar.png`, `teacher-dp-education.png`, `teacher-imehsa-sensei.png`, `teacher-nihongo-mori.png`, `teacher-sama-sensei.png`.
- `UI/neverlost-japan/public/images/japanese/nihongo-mori` — `conversation.png`, `culture.png`, `hero.png`, `jlpt-n1.png`, `jlpt-n2.png`, `jlpt-n3.png`, `jlpt-n4.png`, `jlpt-n5.png`.
- `japanvitta` — `README.md`, `download_materials.py`, `index.html`.
- `japanvitta/materials` — `data.js`, `manifest.json`, `verify_out.txt`, `video-links.json`.
- `neverlost-backend` — `README.md`, `package-lock.json`, `package.json`, `server.js`.
- `platform` — `.env.example`, `README.md`, `Start-Platform.ps1`, `docker-compose.yml`.
- `platform/backend` — `Dockerfile`, `pom.xml`.
- `platform/backend/src/main/java/com/neverlost/platform` — `NeverlostPlatformApplication.java`.
- `platform/backend/src/main/java/com/neverlost/platform/config` — `AppConfig.java`, `CorsProperties.java`, `JwtProperties.java`, `RateLimitProperties.java`, `SecurityProperties.java`, `SeedProperties.java`, `StreamProperties.java`.
- `platform/backend/src/main/java/com/neverlost/platform/domain` — `AuditLog.java`, `Course.java`, `Enrollment.java`, `Lesson.java`, `LessonProgress.java`, `RefreshToken.java`, `Role.java`, `Section.java`, `StreamTokenAudit.java`, `User.java`, `VideoAsset.java`.
- `platform/backend/src/main/java/com/neverlost/platform/repository` — `AuditLogRepository.java`, `CourseRepository.java`, `EnrollmentRepository.java`, `LessonProgressRepository.java`, `LessonRepository.java`, `RefreshTokenRepository.java`, `SectionRepository.java`, `StreamTokenAuditRepository.java`, `UserRepository.java`, `VideoAssetRepository.java`.
- `platform/backend/src/main/java/com/neverlost/platform/security` — `JwtAuthenticationFilter.java`, `JwtService.java`, `PlatformUserDetails.java`, `PlatformUserDetailsService.java`, `SecurityConfig.java`.
- `platform/backend/src/main/java/com/neverlost/platform/service` — `AuditService.java`, `AuthService.java`, `CourseService.java`, `DataSeedRunner.java`, `ProgressService.java`, `StreamService.java`.
- `platform/backend/src/main/java/com/neverlost/platform/streaming` — `VideoCacheService.java`.
- `platform/backend/src/main/java/com/neverlost/platform/web` — `AuthController.java`, `CourseController.java`, `DevStreamController.java`, `GlobalExceptionHandler.java`, `InternalStreamController.java`, `StreamController.java`.
- `platform/backend/src/main/java/com/neverlost/platform/web/dto` — `AuthDtos.java`, `CourseDtos.java`, `StreamDtos.java`.
- `platform/backend/src/main/resources` — `application.yml`.
- `platform/backend/src/main/resources/db/migration` — `V1__init_schema.sql`, `V2__fix_uuid_columns.sql`.
- `platform/docs` — `ARCHITECTURE.md`, `DEPLOYMENT.md`.
- `platform/nginx/conf.d` — `stream.conf`.
- `platform/nginx` — `nginx.conf`.
