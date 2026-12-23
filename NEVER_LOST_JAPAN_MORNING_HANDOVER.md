# Never Lost Japan — Morning Handover

## 1. What Was Broken
- Authenticated administrators could see the 2,666 resources in the Admin Dashboard, but the website catalogue (`/search`, `/library/pdfs`, `/japanese/nihongo-mori/jlpt-n1..n3`) did not load the 1,937 unpublished educational videos.
- **Root cause**: `apps/web-vite/src/lib/api.ts` called all catalogue/resource endpoints with `authenticated = false`, so `auth.ts` never attached the Supabase `Authorization: Bearer` JWT. Every catalogue request hit the Worker as an anonymous guest (`publishedOnly = true`).
- Secondary issues: `LessonPlayer.tsx` blocked admin preview on unpublished lessons, catalogue components did not re-fetch on guest↔admin session transitions, `/api/v1/resource-filters` only returned facets for published resources, and `/api/v1/pdfs` ignored `isAdminPreviewUser`.

## 2. What Was Fixed
- Enabled `"optional"` auth forwarding in `apps/web-vite/src/lib/auth.ts` and `api.ts` for all catalogue/resource endpoints.
- Enabled admin preview in `LessonPlayer.tsx` (`lesson.isPublished || isAdmin`) and added session-reactive reload keys across all catalogue components.
- Updated `/api/v1/resource-filters` and `/api/v1/pdfs` to support `canExposeUnpublished(c)` and added backward-compatible Migration `009_catalogue_filters_and_indexes.sql`.
- Improved `MediaAccess.tsx` capability renewal (operation-aware + 1 retry) and `VideoJsPlayer.tsx` unmount cleanup.
- Added backend (`catalogue-admin.test.ts`) and Playwright E2E regression tests.

## 3. Verification Status
- **Admin video catalogue**: VERIFIED BY AUTOMATED TESTS (backend + Playwright E2E). Live production browser verification pending owner Google OAuth sign-in after deployment.
- **Video playback**: VERIFIED LOCALLY with synthetic video + mocked Drive range tests (60/60 API tests, 25/25 active E2E tests). Live Drive playback in production requires owner verification after deploy.
- **Auth & Smart NIC registration**: VERIFIED BY AUTOMATED TESTS (12 NIC unit tests + 5 NIC E2E tests).
- **CI Checks**: Pending / will be verified on PR before merge.
- **PR & `main` Merge**: In progress (to be updated upon merge).
- **Production Deployment**: NOT triggered tonight (per policy; `.github/workflows/deploy.yml` is `workflow_dispatch` only).

## 4. Required Database Migration (Before or With Tomorrow's Deploy)
Apply `apps/api/migrations/009_catalogue_filters_and_indexes.sql` to Supabase project `fixllwlkekxmdowhxhad` (it is 100% backward-compatible with the currently deployed Worker):
- Adds `public.nl_resource_filters_scoped(kind, visible_only)` so admin filter dropdowns populate for unpublished resources.
- Adds 5 covering foreign-key indexes on `admin_audit_events`, `authorized_video_open_events`, `daily_activity_events`, `eligible_google_accounts`, and `nic_registrations`.

## 5. Remaining Manual Tests for Owner Tomorrow
1. Sign in with Google as Administrator on production after deploying.
2. Open `/japanese/nihongo-mori/jlpt-n1`, `jlpt-n2`, `jlpt-n3`, and `/search?type=video` — confirm all 1,938 videos and category/course filters appear.
3. Open an unpublished N1/N2/N3 video lesson and confirm `"Admin preview (unpublished)"` playback, seeking, and 90s capability renewal work smoothly (and test on iPhone/Android Safari/Chrome).
4. Verify in an incognito window that guests/students still cannot see or play unpublished videos.

## 6. Exact Steps for Tomorrow's UI Upgrade & Production Deployment
1. Pull latest `main` (`git checkout main && git pull origin main`).
2. Build your UI/UX redesign on top of `apps/web-vite` using the contracts in `NEVER_LOST_JAPAN_API_CONTRACT.md` (do not change backend routes or remove `"optional"` auth on catalogue calls).
3. Apply `apps/api/migrations/009_catalogue_filters_and_indexes.sql` to Supabase (`fixllwlkekxmdowhxhad`).
4. Run `npm test`, `npm run build:web`, `node apps/api/scripts/verify-release.mjs`, and `npm run build:api`.
5. Trigger the manual GitHub Actions workflow **"Deploy authorized V1"** (`workflow_dispatch` on `main`).
