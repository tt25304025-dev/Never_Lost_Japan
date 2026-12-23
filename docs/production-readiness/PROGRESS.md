# V1 production readiness progress

Starting point on 10 December 2026 is `migration/v1-hono-vite` at `2c3d0e8c64f21a93b9f8b6d8bdb021d457762f8b`, one commit ahead of origin, with pre-existing frontend, backend, and CI work. Attribution of individual uncommitted changes is unavailable. The full starting status is in the private local checkpoint `%TEMP%/nlj-start-20261210201824.txt`. No reset, stash, commit, or remote change is needed.

| Mission | Status | Files and evidence | Blocker or next action |
| --- | --- | --- | --- |
| 01 | In progress | Reviewed existing completion reports and active React/Vite and Hono Worker entry points. Prior baseline was 29 API/DB and 16 browser tests. | Clean dependency installation is in progress before rerunning local release checks. |
| 04, 06, 24, 25 | Blocked externally | No Supabase environment bindings or linked project reference found locally. | Confirm authorized Supabase and Cloudflare targets and use an authorized Google test account. Continue local verification. |
| 10–14 | In progress | The current grant endpoint allows PDF download only. Real storage adapters deny delivery. | Implement and verify explicit download permission using synthetic media. |

## Implementation and verification

| Mission | Status | Files and evidence | Blocker or next action |
| --- | --- | --- | --- |
| 01 | Completed | Clean npm install passed. Starting status, SHA and owner work retained. | Continue on the same local branch. |
| 02, 06–09, 14, 16 | Locally verified | API typecheck and 31 tests passed. SQL permission checks, profile authorization and publication controls exercised. Audited verified-UUID bootstrap passed in PGlite. | Verify Google login and admin bootstrap against the authorized hosted project. |
| 04–05, 15, 21 | Locally verified | `verify-catalogue.mjs` applied four migrations, imported 2,664 records twice, checked metadata and normalized queries, and restored the database snapshot and audit record. | Confirm hosted project and PostgREST permissions. Rehearse a native logical restore when tooling is available. |
| 10–13, 20 | Locally verified with external cases pending | Migration 004 and media regression tests cover separate download permission, authorized native MP4 ranges, expiry, ban and PDF reader scenarios. Playwright WebKit playback and seek passed after switching to an opaque local watch grant. | Confirm provider, rights and native device behavior. |
| 17–19, 26 | Locally verified | Zero production advisory findings, four moderate development findings. All 1,968 loopback load requests succeeded at 1/5/10/25 concurrent clients. Builds and local/production dry-runs passed. | Hosted metrics and provider range behavior need the confirmed target. |
| 22–23, 27–28 | Implemented | CI, manual deployment workflow, Windows controls, release scan and runbooks prepared. Local Wrangler API, nested route, guest denial and authorized range smoke checks passed. | Supply hosted credentials through the secret store and run hosted Actions after authorization. |
| 24–25 | Blocked | Wrangler account check returned unauthenticated. No dedicated linked Supabase project or permanent Worker verified. | Follow the owner steps in the handover. |
| 29 | Completed | `PDF_STORAGE_DECISION.md` records official rates, exact video snapshot size and request/storage estimates. | Account-specific spending and usage metrics await owner access. |

| Mission | Final evidence | Next action |
| --- | --- | --- |
| 03, 11, 13, 20, 26 | 20 Chromium checks and 12 targeted Firefox/WebKit checks passed. The release run captured 13 screens and a local performance probe. Protected PDF bytes were served online and excluded from the PWA caches. | Native Safari, install prompts, historical service-worker updates and real provider verification remain hosted/device work. |
| 30 | Bilingual handover complete at `NEVER_LOST_JAPAN_V1_MORNING_HANDOVER.md`. Final local gates include 31 backend tests, 32 browser checks, full catalogue import and disposable restore, zero production advisories and 1,968 successful loopback requests. | Owner confirms hosted targets, authorized accounts and distribution rights before launch. |
