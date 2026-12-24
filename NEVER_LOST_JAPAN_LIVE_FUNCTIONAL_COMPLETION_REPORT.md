# Never Lost Japan — Live Functional Completion Report

## 1. Executive Summary

Migration `009_catalogue_filters_and_indexes.sql` has been applied to production Supabase (`fixllwlkekxmdowhxhad`), and the stabilized `main` branch (`45a6ecd`) has been deployed to Cloudflare Workers (`https://neverlost-japan.rttthushan2.workers.dev`) via GitHub Actions `Deploy authorized V1` run `51484533546`.

Interactive administrator Google OAuth login and live Google Drive video playback in the browser could not be executed autonomously because interactive Google credentials are only available to the owner. All non-interactive live production checks, database checks, backend tests, and Playwright E2E tests passed.

## 2. Root Causes Discovered & Fixed

1. **Unauthenticated Catalogue Requests (`apps/web-vite/src/lib/api.ts`, `auth.ts`)**:
   - `fetchJlptLevel`, `fetchCourse`, `fetchLesson`, `searchResources`, `fetchFacets`, and `fetchResource` omitted the `authenticated` flag (defaulting to `false`), so `Authorization: Bearer <jwt>` was never attached even for signed-in administrators. Fixed by introducing `"optional"` auth mode in `auth.ts` and enabling it on all catalogue endpoints in `api.ts`.
2. **Lesson Player Admin Preview Gate (`LessonPlayer.tsx`)**:
   - `LessonPlayer.tsx` gated `<AccessMedia>` on `lesson.isPublished`, blocking admin preview on `/japanese/nihongo-mori/jlpt-n1..n3/:course/lesson/:id`. Fixed to allow `lesson.isPublished || isAdmin` with an `"Admin preview (unpublished)"` badge.
3. **Session-Transition Stale State**:
   - Catalogue components (`ResourceBrowser`, `LessonCard`, `ChapterAccordion`, `CourseHeroCard`, `ResourcePage`, `ReaderPage`, `TrendingVideos`) now include `sessionKey` (`user.id + user.status`) in load dependencies so login/logout immediately updates catalogue visibility.
4. **Admin Filter Facets & PDFs (`v1.ts`, `supabase.ts`, `009_catalogue_filters_and_indexes.sql`)**:
   - Updated `/api/v1/resource-filters` and `/api/v1/pdfs` to respect `canExposeUnpublished(c)`, and added `nl_resource_filters_scoped(kind, visible_only)` plus 5 covering FK indexes.
5. **Capability Renewal & Player Cleanup (`MediaAccess.tsx`, `VideoJsPlayer.tsx`)**:
   - Made `renewMediaSource` operation-aware with 1 automatic retry and added `<video>` unmount cleanup.

## 3. Database, CI/CD & Production Deployment Status

- **Supabase Migration `009_catalogue_filters_and_indexes`**: **VERIFIED LIVE** (`20261224014022` applied to `fixllwlkekxmdowhxhad`).
  - Live resource counts: `total: 2,666`, `videos: 1,938`, `pdfs: 728`, `published: 2`.
  - Live RPC check: `nl_resource_filters_scoped('video', false)` returns `21` video courses; `nl_resource_filters_scoped('video', true)` returns `0`.
- **GitHub PRs & CI**:
  - PR #4 (`https://github.com/tt25304025-dev/Never_Lost_Japan/pull/4`) merged at `497bd47` (CI `51442851394` & `51443266406` PASSED).
  - PR #5 (`https://github.com/tt25304025-dev/Never_Lost_Japan/pull/5`) merged at `45a6ecd` (CI `51482364485` & `51482794183` PASSED).
- **Production Deployment**:
  - Workflow: `Deploy authorized V1` (`https://github.com/tt25304025-dev/Never_Lost_Japan/actions/runs/51484533546`) — **PASSED** (`checks / api` 47s, `checks / web` 2m15s, `deploy` 54s).
  - Target: `https://neverlost-japan.rttthushan2.workers.dev`

## 4. Subsystem Classification

| Subsystem | Classification | Evidence |
| --- | --- | --- |
| Production API Health & Origin | **VERIFIED LIVE** | `verify-deploy.mjs` passed 9/9 checks; `/api/v1/health` returned `200 OK` (`environment: production`, `authMode: supabase`, `resources: 2666`, `published: 2`). |
| Supabase Database & Migration 009 | **VERIFIED LIVE** | Migration `009` applied (`20261224014022`); `nl_resource_filters_scoped` and resource counts verified via SQL. |
| Production Frontend Shell & Guest Isolation | **VERIFIED LIVE** | Playwright Chromium verified `/`, `/login` (`Continue with Google` visible & enabled), `/search`, `/library/pdfs`, `/japanese/nihongo-mori`, `/japanese/nihongo-mori/jlpt-n1` with 0 uncaught page errors, 0 5xx responses, and `401` on guest `/access`. |
| Backend API & Security Controls | **AUTOMATED TESTS PASSED** | 60/60 Vitest tests pass (`catalogue-admin.test.ts`, `api.test.ts`, `nic-registration.test.ts`, `media-drive.test.ts`, `media-pdf.test.ts`, `drive-auth.test.ts`, `foundation.test.ts`, `postgres.test.ts`). |
| Frontend E2E & PWA Caching | **AUTOMATED TESTS PASSED** | 25/25 active Playwright E2E tests pass (1 visual capture test skipped by design), including admin preview & sign-out isolation. |
| Admin Catalogue & Live Google Drive Playback | **BLOCKED (External Auth)** | Requires interactive administrator Google OAuth sign-in on `https://neverlost-japan.rttthushan2.workers.dev/login` to verify live admin catalogue rendering, MP4 playback, seeking, fullscreen, and >120s capability renewal. |

## 5. Manual Verification Required by Owner

1. Open `https://neverlost-japan.rttthushan2.workers.dev/login` and click **Continue with Google** as Administrator.
2. Verify `/japanese/nihongo-mori/jlpt-n1`, `jlpt-n2`, `jlpt-n3`, and `/search?type=video` display all 1,938 videos and filter dropdowns.
3. Play representative N1, N2, and N3 videos via `"Admin preview (unpublished)"`, testing startup, pause/resume, forward/backward seeking, fullscreen, and continuous playback past 120 seconds (capability renewal).
4. Verify in an incognito browser that guests and ordinary students cannot access unpublished videos.
5. Note: 727 educational PDFs remain stored locally and are not yet uploaded to cloud storage.

## 6. Readiness for UI/UX Upgrade

The backend, database, authentication, media capability architecture, and frontend data-fetching layer are deployed, synchronized on `main`, and ready for the UI/UX upgrade once the owner confirms live Google Drive video playback after signing in.
