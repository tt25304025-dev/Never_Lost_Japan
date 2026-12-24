# Never Lost Japan — Master Backend Stabilization Final Report

## 1. Executive Summary

The Never Lost Japan backend (`apps/api`) and frontend integration layer (`apps/web-vite`) were audited, stabilized, and verified ahead of tomorrow's UI/UX upgrade.

### Highest-Priority Defect Resolved: Website Video Catalogue Not Loading for Administrators

- **Root Cause**:
  1. In `apps/web-vite/src/lib/api.ts`, all public-or-admin catalogue and resource endpoints (`fetchJlptLevel`, `fetchCourse`, `fetchLesson`, `searchResources`, `fetchFacets`, `fetchResource`) called `api(path, init)` with `authenticated` defaulting to `false`. Consequently, `apps/web-vite/src/lib/auth.ts` never loaded the Supabase session or attached `Authorization: Bearer <access_token>`. Even when signed in as an administrator, every catalogue request arrived at the Cloudflare Worker as an unauthenticated guest (`c.get("user") === null`), forcing `publishedOnly = true` and hiding all 1,937 unpublished educational videos and 727 unpublished PDFs.
  2. `apps/web-vite/src/components/japanese/jlpt-n3/LessonPlayer.tsx` gated `<AccessMedia>` on `lesson.isPublished`, blocking administrator preview on lesson routes even after fetching lesson metadata.
  3. Catalogue components (`ResourceBrowser`, `LessonCard`, `ChapterAccordion`, `CourseHeroCard`, `LessonPlayer`, `ResourcePage`, `ReaderPage`, `TrendingVideos`) did not include user session identity/status in their load dependencies, creating race conditions and stale UI state across guest-to-admin login and admin-to-guest logout transitions.
  4. `GET /api/v1/resource-filters` (and SQL `nl_resource_filters`) hardcoded `is_published = true`, leaving filter dropdowns empty for unpublished resources.
  5. `GET /api/v1/pdfs` only checked `DEV_EXPOSE_CATALOGUE_METADATA` and omitted `isAdminPreviewUser(c.get("user"))`.

## 2. Subsystem Verification Status

| Subsystem | Status | Notes |
| --- | --- | --- |
| Video Catalogue & Admin Preview | VERIFIED BY AUTOMATED TESTS | Backend regression test + Playwright E2E verified; live Supabase query confirmed 1,938 videos (820 N1, 601 N2, 516 N3, 1 pilot) have valid `course_slug`. |
| Backend API (`apps/api`) | VERIFIED BY AUTOMATED TESTS | 60/60 Vitest tests pass across 8 test files; TypeScript `tsc --noEmit` and Wrangler dry-run pass. |
| Auth & Smart NIC Registration | VERIFIED BY AUTOMATED TESTS | Google OAuth PKCE flow, old/new NIC validation, leap-year handling, HMAC fingerprint uniqueness, and admin review verified. |
| Supabase Database (`fixllwlkekxmdowhxhad`) | VERIFIED LIVE (READ-ONLY) | 2,666 resources (1,938 videos, 728 PDFs, 2 published). Migrations `001`–`008` applied. Migration `009_catalogue_filters_and_indexes.sql` prepared (backward-compatible). |
| Google Drive Streaming | VERIFIED BY AUTOMATED TESTS | Service account JWT assertion, token caching/refresh coalescing, HTTP 206 range proxy, 120s HMAC capability, and fail-closed error mapping verified. |
| Video Player & Renewal | VERIFIED LOCALLY | Position/play-state preservation, unmount cleanup, and 90s capability renewal with 1 retry implemented and E2E tested with synthetic video. Live Drive playback requires interactive admin browser test. |
| PDF Backend Readiness | VERIFIED BY AUTOMATED TESTS | Range delivery, PDF.js viewer, zoom/pagination, and download gating verified on synthetic/pilot PDFs. 727 educational PDFs remain local per mission scope. |
| Frontend Integration (`apps/web-vite`) | VERIFIED LOCALLY | Production build, test build, bundle secret scan, and 25/25 active Playwright E2E tests pass. |

## 3. Files Modified & Created

- `apps/web-vite/src/lib/auth.ts`: Added `"optional"` auth mode to `request()` so catalogue endpoints attach the Supabase JWT when signed in, refresh expired tokens, and fall back cleanly to guest mode if a stale session is cleared.
- `apps/web-vite/src/lib/api.ts`: Enabled `"optional"` auth for `fetchJlptLevel`, `fetchCourse`, `fetchLesson`, `searchResources`, `fetchFacets`, `fetchResource`; added `operation` parameter to `renewMediaSource`.
- `apps/web-vite/src/components/japanese/jlpt-n3/LessonPlayer.tsx`: Enabled administrator preview for unpublished lessons (`lesson.isPublished || isAdmin`) with `"Admin preview (unpublished)"` badge and session-reactive reloading.
- `apps/web-vite/src/components/ResourceBrowser.tsx`, `LessonCard.tsx`, `ChapterAccordion.tsx`, `CourseHeroCard.tsx`, `ResourcePage.tsx`, `ReaderPage.tsx`, `TrendingVideos.tsx`: Added session-reactive reload keys and `AbortController` cleanup in `CourseHeroCard`.
- `apps/web-vite/src/components/MediaAccess.tsx`: Passed `operation` to `renewMediaSource` and added 1 automatic retry on transient renewal failure.
- `apps/web-vite/src/components/video/VideoJsPlayer.tsx`: Added unmount cleanup (`pause`, `removeAttribute("src")`, `load()`) to prevent background buffering/memory leaks.
- `apps/api/src/routes/v1.ts`: Updated `/api/v1/resource-filters` and `/api/v1/pdfs` to respect `canExposeUnpublished(c)`.
- `apps/api/src/services/catalogue.ts`: Updated `resourceFilters(type, publishedOnly)` to support unpublished facets for admins.
- `apps/api/src/repositories/supabase.ts`: Updated `resourceFilters(type, publishedOnly)` to call `nl_resource_filters_scoped` when `publishedOnly === false`, with graceful fallback to `nl_resource_filters` until Migration `009` is applied.
- `apps/api/migrations/009_catalogue_filters_and_indexes.sql`: Added `nl_resource_filters_scoped` and 5 covering foreign-key indexes.
- `apps/api/tests/catalogue-admin.test.ts` & `apps/web-vite/e2e/flows.spec.ts`: Added backend and E2E regression tests for admin catalogue visibility, preview, download gating, and sign-out isolation.

## 4. Release & CI Verification

- **Stabilization PR**: `https://github.com/tt25304025-dev/Never_Lost_Japan/pull/4`
- **Merge Commit on `main`**: `497bd47`
- **GitHub Actions CI**:
  - PR #4 CI Run `51442851394`: **PASSED** (`api` + `web`)
  - `main` Push CI Run `51443266406`: **PASSED** (`api` + `web`)
- **Production Deployment**: Intentionally deferred to tomorrow (`workflow_dispatch` only); migration `009_catalogue_filters_and_indexes.sql` is ready and backward-compatible.
