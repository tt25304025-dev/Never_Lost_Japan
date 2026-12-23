# Never Lost Japan — Smart Sri Lankan NIC Registration Report

## 1. Implementation Summary

Implemented an automated, privacy-preserving Sri Lankan National Identity Card (NIC) registration system on top of the existing Never Lost Japan architecture (React + Vite + TypeScript frontend, Hono + TypeScript backend on Cloudflare Workers, Supabase Google OAuth, and Supabase PostgreSQL).

- **Returning approved users** (`approved`, `administrator`) bypass NIC entry and keep full access.
- **New / pending users** sign in with Google, enter their Sri Lankan NIC number on `/register`, and accept the Terms and Privacy Policy.
- **Valid, unique NICs** are automatically approved immediately (`status = 'approved'`, `approval_method = 'auto_nic'`).
- **Invalid, duplicate, or manual-review submissions** enter `pending_review` without granting access to protected videos, PDFs, or downloads, and appear in the extended Admin Dashboard (`Registrations` tab).
- **Banned accounts** are strictly blocked from registration and cannot be auto-approved.

---

## 2. Registration Workflow

1. **Google Sign-In**: User authenticates via Supabase Google OAuth (or local synthetic auth in `local-test` mode).
2. **NIC Entry (`/register`)**: User views their signed-in Google name and email, reads why NIC verification is requested, enters their Sri Lankan NIC (or checks the manual-review option for exceptional circumstances), and accepts the Terms and Privacy Policy.
3. **Server-Side Validation (`POST /api/v1/registration`)**:
   - Trims leading/trailing whitespace and normalizes suffix case (`v`/`x` -> `V`/`X`).
   - Validates 9-digit + `V`/`X` and 12-digit formats against Department for Registration of Persons (DRP) date-encoding rules.
4. **Duplicate Check**:
   - Converts old 9-digit NICs (`YYDDDSSSS[V|X]`) to canonical 12-digit equivalents (`19YYDDD0SSSS`) and computes an HMAC-SHA256 fingerprint using `NIC_FINGERPRINT_SECRET`.
   - Atomically checks and claims the fingerprint in PostgreSQL (`nl_register_nic` with advisory locks and a partial unique index) or `MemoryStore`.
5. **Decision**:
   - **PASS**: Account status becomes `approved` immediately; user can access courses, videos, and PDFs.
   - **FAIL / Duplicate / Manual Request**: Registration enters `pending_review`; user sees:
     `"We couldn't automatically validate your registration details. Your account is pending admin review. Please wait for approval."`
   - **Temporary server/network errors**: UI displays a retry message without misclassifying the user's NIC as invalid.

---

## 3. NIC Validation Rules and Sources

Rules were verified against Sri Lankan **Department for Registration of Persons (DRP)** documentation and established DRP encoding specifications:

- **Old Format**: `^\d{2}\d{3}\d{4}[VX]$` (9 digits + `V` or `X`, case-insensitive, whitespace-trimmed). Birth year = `1900 + YY`.
- **New Format**: `^\d{4}\d{3}\d{5}$` (12 digits, whitespace-trimmed). Birth year = `YYYY`.
- **Old-to-New Equivalence**: `YYDDDSSSS[V|X]` maps to canonical `19YYDDD0SSSS` for duplicate detection across formats.
- **Gender & Day-of-Year (`DDD`)**:
  - Male: `001`–`366`
  - Female: `501`–`866` (`dayOfYear = DDD - 500`)
  - Values `000`, `367`–`500`, and `867`–`999` are rejected.
- **DRP 366-Day Calendar Convention**:
  - DRP encodes days against a fixed 366-day table where February always has 29 days (day `60` / `560` = Feb 29, day `61` / `561` = Mar 1, day `366` / `866` = Dec 31).
  - Day `60` / `560` (Feb 29) is rejected for non-leap years.
  - Birth years `< 1900` or dates in the future are rejected.
- **No Undocumented Checksums**: No invented checksum digit rules are applied; format validation is never represented as government-confirmed identity or citizenship verification.

---

## 4. Database Migration Details

Created `apps/api/migrations/007_nic_registration.sql`:

- **Table `public.nic_registrations`**:
  - `id` (`uuid PK`), `user_id` (`uuid UNIQUE FK -> public.profiles(id) ON DELETE CASCADE`)
  - `nic_fingerprint` (`text`, server-only HMAC-SHA256 hex), `nic_last4` (`text`), `nic_format` (`'old_9' | 'new_12' | 'other'`)
  - `validation_status` (`'valid' | 'pending_review' | 'approved' | 'rejected' | 'correction_requested'`)
  - `validation_reason` (`text`), `approval_method` (`'auto_nic' | 'manual_admin' | 'eligible_allowlist'`)
  - `terms_accepted_at`, `submitted_at`, `reviewed_at`, `reviewed_by`, `updated_at`
- **Unique Index**: `nic_registrations_claimed_fingerprint_idx` on `(nic_fingerprint)` where `nic_fingerprint IS NOT NULL AND validation_status IN ('valid', 'approved', 'pending_review', 'correction_requested')`.
- **RLS & Grants**: `ENABLE ROW LEVEL SECURITY`, `REVOKE ALL` from `PUBLIC, anon, authenticated`, `GRANT ... TO service_role`, and `nic_registrations_select_self` policy.
- **RPC Functions**:
  - `public.nl_register_nic(...)`: Advisory-locked atomic registration, duplicate check, auto-approval, and audit logging.
  - `public.nl_my_registration(uuid)`: Returns registration record omitting `nic_fingerprint`.
  - `public.nl_admin_registrations(...)`: Paginated admin list omitting `nic_fingerprint`.
  - `public.nl_admin_review_registration(...)`: Admin `approve`, `reject`, and `request_correction` with duplicate-NIC approval guard and audit logging.
  - `public.nl_statistics(date)`: Extended with `registrations` counts (`total`, `autoApproved`, `manualApproved`, `pendingReview`, `rejected`, `correctionRequested`).

---

## 5. API Changes

- `GET /api/v1/registration`: Authenticated user's profile and registration record (never returns `nic_fingerprint`).
- `POST /api/v1/registration`: Authenticated NIC validation, rate-limited (8 requests/minute/user), atomic duplicate check, auto-approval or `pending_review` submission.
- `GET /api/v1/admin/registrations`: Admin-only paginated registration list with `status` and `q` filters.
- `POST /api/v1/admin/registrations/:userId/review`: Admin-only `approve`, `reject`, or `request_correction` decision. Blocks approving `duplicate_nic` or `banned` accounts.
- `GET /api/v1/admin/statistics`: Extended with `registrations` summary metrics.

---

## 6. Frontend Changes

- `apps/web-vite/src/pages/RegisterPage.tsx` (route `/register`): Responsive registration page matching Never Lost Japan's dark/gold design (`nl-panel`, `nl-input`, `nl-button`), showing Google account name/email, NIC input with immediate format hint, explanation of why NIC is requested, Terms & Privacy checkbox, manual-review fallback, loading state, auto-approval confirmation, and pending-review screen.
- `apps/web-vite/src/lib/nic.ts`: Client-side NIC format/date hint helper and masked NIC formatter (`••••••159V` / `••••••••0159`).
- `apps/web-vite/src/pages/DashboardPage.tsx`: Added `"Complete NIC registration"` link for pending non-banned users.
- `apps/web-vite/src/lib/api.ts` & `apps/web-vite/src/App.tsx`: Added registration API client methods/types and wired `/register` to `RegisterPage`.

---

## 7. Admin Dashboard Changes

Extended `apps/web-vite/src/pages/AdminDashboardPage.tsx`:

- **Overview tab**: Added `Total registrations`, `Auto-approved NICs`, `Pending NIC reviews`, and `Rejected registrations` metric cards.
- **New `Registrations` tab**: Filter by status (`all`, `pending_review`, `correction_requested`, `approved`, `rejected`), search by email/name/last4, view masked NIC, validation reason, submission timestamp, and approval method, and perform `Approve`, `Request correction`, `Reject`, and `Ban`/`Unban` actions (with `Approve` disabled for `duplicate_nic` conflicts).

---

## 8. Privacy and Security Measures

- Raw NIC numbers are **never** stored in the database, logs, browser storage, analytics, error messages, or public APIs.
- Duplicate detection uses server-side HMAC-SHA256 (`NIC_FINGERPRINT_SECRET`) over the canonicalized NIC.
- `nic_fingerprint` is stripped from all RPC JSON outputs (`to_jsonb(v_reg) - 'nic_fingerprint'`) and never returned to clients or admins.
- Audit events record `registration.auto_approved`, `registration.pending_review`, `registration.approve`, `registration.reject`, and `registration.request_correction` without raw NICs or fingerprints.
- Per-user registration rate limiting (`429 RATE_LIMITED`) mitigates brute-force and enumeration attempts.
- Duplicate NIC responses do not reveal which existing account owns the conflicting NIC.
- Pending, rejected, and banned users remain blocked (`403`) from all protected media and admin endpoints.

### Secret Management, Data Retention & Account Recovery

- **Secret Management**: `NIC_FINGERPRINT_SECRET` must be set as a Cloudflare Worker secret (`wrangler secret put NIC_FINGERPRINT_SECRET`) in production (minimum 16 random bytes; recommended 32-byte hex/base64). Never commit it to Git. Rotating `NIC_FINGERPRINT_SECRET` would invalidate future duplicate matching against older fingerprints unless re-keyed.
- **Data Retention**: `nic_registrations` retains only the salted HMAC fingerprint (for duplicate prevention), `nic_last4`, `nic_format`, and review metadata. Deleting a user from `auth.users` / `public.profiles` cascades to `nic_registrations`.
- **Account Recovery**: If a legitimate student loses access to their Google account and registers with a new Google account using the same NIC, the new submission enters `pending_review` (`duplicate_nic`). An administrator can verify the user's request out-of-band, revoke/reject the old account's registration (which clears `nic_fingerprint`), and then approve or ask the new account to resubmit.

### Existing User Policy Recommendation

- Existing approved and administrator accounts are preserved untouched and do not require re-verification. If desired in the future, an optional voluntary NIC-linking prompt can be offered on `/account` without revoking existing access.

---

## 9. Automated Test Results

- **Backend Typecheck (`npm run typecheck`)**: Passed (0 errors).
- **Backend Vitest Suite (`npm run test`)**: **7 test files, 58 tests passed** (including `tests/nic-registration.test.ts` with 12 tests and `tests/postgres.test.ts` with 4 PGlite PostgreSQL migration/RLS/RPC tests).
- **Frontend Production Build (`npm run build:web`)**: Passed (`tsc --noEmit && vite build`).
- **Worker Dry-Run Bundle (`npm run build:api`)**: Passed (`wrangler deploy --dry-run`).
- **Release Bundle Scan (`node apps/api/scripts/verify-release.mjs`)**: Passed (no private markers leaked).
- **Playwright E2E (`npm run test:e2e -w apps/web-vite`)**: **24 passed, 1 skipped** (`00-visual.spec.ts` optional screenshot capture), covering all existing flows plus 5 new NIC registration & mobile layout E2E tests in `apps/web-vite/e2e/nic-registration.spec.ts`.

---

## 10. Existing CI Failure Resolution Status

1. **Missing `apps/api/fixtures/public_catalogue.json`**:
   - **Root Cause**: `public_catalogue.json` is intentionally gitignored as a large local-only fixture, causing `tests/api.test.ts` to throw `ENOENT` in CI.
   - **Resolution**: Updated `apps/api/tests/api.test.ts` to always verify committed fixtures (`slim_catalogue.json`, `published_mocks.json`) and run the 2664-resource `public_catalogue.json` check conditionally when the local file exists (`it.skipIf(!existsSync(...))`).
2. **Playwright search/filter test failing to display `2 results`**:
   - **Root Cause**: In `apps/web-vite/src/components/ResourceBrowser.tsx`, rapid consecutive `change()` calls (`input.fill("")` followed immediately by `selectOption("video")`, `N1`, `v1-synthetic`) read stale `useSearchParams` state before React Router committed the `q=""` replacement, leaving `q=Shinkanzen Master` active.
   - **Resolution**: Added a synchronous `latestParams` ref in `ResourceBrowser.tsx` so consecutive filter updates always compose on the latest parameters. Verified locally: `flows.spec.ts:28` passes consistently.
3. **GitHub default branch configuration preventing manual deployment workflow execution**:
   - **Root Cause**: GitHub repository `default_branch` was set to `migration/v1-hono-vite` instead of `main` (where `.github/workflows/deploy.yml` resides).
   - **Resolution**: Updated repository default branch to `main` via `gh repo edit tt25304025-dev/Never_Lost_Japan --default-branch main`.

---

## 11. Required Environment Variable Names

- `NIC_FINGERPRINT_SECRET` (Cloudflare Worker secret; required in `ENVIRONMENT=production` for NIC registration).
- Existing Worker secrets unchanged: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

---

## 12. Production Deployment Readiness

- **Code & CI**: Ready for PR review and merge to `main`.
- **Pending Owner Actions**:
  1. Review and merge PR from `feature/smart-nic-registration` into `main`.
  2. Apply `apps/api/migrations/007_nic_registration.sql` to the production Supabase database (after backup).
  3. Set `NIC_FINGERPRINT_SECRET` in Cloudflare Workers production secrets.
  4. Trigger the authorized production deployment workflow (`deploy.yml`) after approval.

---

## 13. Known Limitations

- Rate limiting for `POST /api/v1/registration` uses an in-memory per-isolate bucket (effective per Worker isolate; for strict global cross-POP rate limiting, bind a dedicated Cloudflare Rate Limiting rule).
- Duplicate NIC conflicts intentionally block one-click approval; an admin must first reject/revoke the conflicting registration before the new submission can be approved.
