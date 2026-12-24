# Never Lost Japan — Test & Security Report

## 1. Automated Test Results

### Backend (`apps/api` — Vitest)

- **Command**: `npm test` (`vitest run`)
- **Result**: **8 test files passed, 60/60 tests passed, 0 failed, 0 skipped**.
  - `tests/api.test.ts` (21 tests)
  - `tests/nic-registration.test.ts` (12 tests)
  - `tests/media-drive.test.ts` (8 tests)
  - `tests/foundation.test.ts` (8 tests)
  - `tests/media-pdf.test.ts` (4 tests)
  - `tests/postgres.test.ts` (4 tests)
  - `tests/drive-auth.test.ts` (2 tests)
  - `tests/catalogue-admin.test.ts` (1 comprehensive regression test)

### Frontend End-to-End (`apps/web-vite` — Playwright Chromium)

- **Command**: `npm run test:e2e -w apps/web-vite`
- **Result**: **25 passed, 1 skipped (visual screenshot capture `00-visual.spec.ts:49` skipped by default), 0 failed**.
- Verified flows:
  - Guest N1/N2/N3 browsing & teaching order
  - Japanese/English alias search, course/category/subcategory filters, PDF pagination
  - Guest, pending, and banned isolation on video/PDF access
  - Video playback, seeking, previous/next navigation, and download permission gating
  - PDF rendering, pagination, zoom, fit-width, fullscreen, and damaged/expired failure paths
  - Admin user search, approve/ban/unban, audit log, eligibility, publication toggle
  - Admin unpublished catalogue visibility, preview, and immediate loss of access on sign-out
  - Smart NIC registration (auto-approval, returning user, banned user, manual review, mobile layout)
  - PWA manifest, offline shell, and zero cached `/api/` responses in Service Worker caches

### Build, Bundle & Dependency Security Checks

- `npm run typecheck`: Passed (0 errors)
- `npm run build:web`: Passed
- `npm run build:api` (`wrangler deploy --dry-run`): Passed (`Total Upload: 2000.69 KiB / gzip: 382.56 KiB`)
- `node apps/api/scripts/verify-release.mjs`: Passed (`Production browser bundle passed the private-marker scan.`)
- `npm audit --omit=dev`: **0 vulnerabilities**

- **GitHub Actions CI**:
  - PR #4 (`https://github.com/tt25304025-dev/Never_Lost_Japan/pull/4`): Run `51442851394` — **PASSED** (`api` + `web`).
  - `main` (`497bd47`): Run `51443266406` — **PASSED** (`api` + `web`).

## 2. Security Audit Summary

- **Access Control & Isolation**:
  - Guest, `pending_eligibility`, `authenticated`, and `banned` accounts are strictly blocked from unpublished resources (404 on detail, 403 on `/access`, `/download`, `/media/*`).
  - Media streaming endpoints (`/api/v1/media/drive/:code`, `/api/v1/media/pdf/:code`) verify HMAC-signed 120s capabilities, resource ID/code/operation binding, and live `accountById` status on every request — banning a user immediately revokes active playback/range requests.
  - Admin preview does not bypass `download_allowed: false` (`403 DOWNLOAD_NOT_ALLOWED`).
- **Database & RLS (`fixllwlkekxmdowhxhad`)**:
  - `resource_catalogue_private` schema has RLS enabled with no public policies and is accessible only via `service_role` RPCs.
  - `nic_registrations` strips `nic_fingerprint` from all RPC outputs (`nl_register_nic`, `nl_my_registration`, `nl_admin_registrations`).
  - Supabase Security Advisor flagged `auth_leaked_password_protection` (WARN) — low relevance for Google OAuth-only auth, but can be enabled in Supabase Auth settings.
- **PWA Caching**:
  - `navigateFallbackDenylist` excludes `/api/*` and `/auth/*`; runtime caching only caches `/images/*`. Verified by Playwright that no `/api/` responses are cached.

## 3. Remaining Live Verification Limitations

- Interactive Google OAuth login as the production administrator (`https://neverlost-japan.rttthushan2.workers.dev`) and live Google Drive video playback in Chrome/Edge/Safari/iOS/Android could not be executed autonomously without interactive OAuth credentials and physical mobile devices.
