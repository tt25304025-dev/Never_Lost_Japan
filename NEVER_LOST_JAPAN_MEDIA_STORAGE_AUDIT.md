# Never Lost Japan — Complete Media Storage Audit

**Audit Date:** 2026-12-23  
**Audit Mode:** Strictly Read-Only (No files moved, uploaded, or deleted; no database records modified; no Drive permissions changed; no resources published; no billing enabled; no production changes)  
**Scope:** Video Storage (Google Drive), PDF Storage (Local & Cloud), Cloudflare Worker & Supabase Infrastructure, Storage Solution Comparison, Performance/Cost Modeling, and ¥0 Target Architecture Plan.

---

## Executive Summary

| Domain | Verified Status | Key Finding |
| :--- | :--- | :--- |
| **Educational Videos** | **1,937** mapped in Supabase (`is_published = false`) | **Live-verified** via service account (`neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com`): **1,937 / 1,937** `video/mp4` files accessible (**195.89 GiB / 210.34 GB**), **0** missing (404), **0** inaccessible (403), **0** size/MD5 mismatches vs snapshot, and **100%** Supabase `file_id` mapping match (`19f53ec490591fc382291d59af4726ad`). **3 duplicate MD5 pairs** (6 files, ~236.19 MiB extra) exist. **9/9** sampled files passed `HTTP 206` head + 1 MiB seek range tests (`ftyp=True`). **Note:** 3 unrelated personal PDFs are also visible inside the shared scope. |
| **Educational PDFs** | **727** mapped in Supabase (`is_published = false`) | Live local scan of `C:\Users\Thushan\Desktop\PDF\Library` verified **808** `.pdf` files (**12.72 GiB / 13.66 GB**), **727** unique SHA-256 hashes (**10.10 GiB / 10.84 GB**), and **81** exact duplicate copies (**2.62 GiB**). **0** missing, **0** zero-byte, **0** bad `%PDF-` headers, **0** unreadable. **1** file (`JP-000670`) has a historical `OPEN_ERROR: FileDataError` and **2** (`JP-000430`, `JP-000591`) have `REPAIRED_ON_OPEN`. **0** educational PDFs exist in cloud storage. |
| **Pilot Media** | **2** published (`PILOT-VID-001`, `PILOT-PDF-001`) | Both are stored privately in Google Drive (`NeverLost-Japan-Pilot`) and served via Cloudflare Worker (`https://neverlost-japan.rttthushan2.workers.dev`) using `neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com`. |
| **Supabase (`fixllwlkekxmdowhxhad`)** | `ACTIVE_HEALTHY` (`ap-northeast-1`, Tokyo) | Database size: **26 MB** (5.2% of 500 MB Free limit). **2,666** total resources (2,664 educational + 2 pilot). `storage.buckets` is **empty (0 buckets, 0 objects)**. All 7 migrations applied. |
| **Cloudflare Worker** | Live (`CF-RAY: NRT` Tokyo edge) | `/api/v1/health` returns `200 OK`; guest `/api/v1/resources/PILOT-VID-001/access` returns `401 Unauthorized` with strict security headers. **58/58** API unit tests pass locally. |
| **Target ¥0 Architecture** | **Cloudflare Worker + Private Google Drive** | **¥0/month** for 50–150 DAU (and up to ~500 DAU with careful range-request & auth caching). Fits 10.84 GB PDFs in a single 15 GB consumer Google Drive account (or 2 accounts if needed) without activating R2 billing. |

> [!IMPORTANT]
> **Fact vs. Estimate Distinction:** All local PDF counts/hashes/sizes, Supabase row counts/database size, API unit test results (58/58), and live Worker HTTP headers were **directly observed** during this audit. The 1,937-video Drive breakdown relies on the owner-API inventory snapshot (`drive_inventory.private.json`, `2026-12-10T12:54:32Z`) and Supabase `resource_catalogue_private` tables. Traffic, bandwidth, latency, and cost projections for 50 / 150 / 500 DAU are **modeled estimates**.

---

## 1. Current Storage Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Client (Web / Mobile)                           │
│   - Requests /api/v1/resources/:code/access (authenticated Bearer JWT)  │
│   - Receives 120s HMAC capability URL (/api/v1/media/drive/:code or     │
│     /api/v1/media/pdf/:code) — NEVER sees Drive file_id or credentials  │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS (HTTP 200 / 206 Range)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               Cloudflare Worker (neverlost-japan, Free Tier)            │
│   - Edge: Tokyo (NRT) / Colombo (CMB)                                   │
│   - Verifies Supabase JWT & account status (approved / administrator)   │
│   - Enforces MEDIA_DELIVERY_ENABLED, pilot allowlist, download_allowed  │
│   - Signs & verifies 120s HMAC-SHA256 capabilities (drive-capability.ts)│
│   - Caches Google OAuth2 access token in isolate (5-min refresh skew)   │
│   - Proxies byte ranges (Accept-Ranges: bytes, 206 Partial Content)     │
└──────────────┬───────────────────────────────────────────┬──────────────┘
               │ Service Account JWT Bearer                │ Service Role RPC
               │ (drive.readonly, 15s timeout, 3 retries)  │ (nl_private_storage)
               ▼                                           ▼
┌────────────────────────────────────┐    ┌───────────────────────────────┐
│        Google Drive (Private)      │    │   Supabase (ap-northeast-1)   │
│  - Educational: 1,937 MP4s (unshared│   │  - Postgres 17.12 (26 MB)     │
│    with service account)           │    │  - resource_catalogue_private │
│  - Pilot: 2 files (Viewer shared)  │    │  - Storage Buckets: 0 (Empty) │
└────────────────────────────────────┘    └───────────────────────────────┘
```

### Key Architectural Observations
1. **Opaque Resource Codes:** Clients only ever reference `public_resource_code` (e.g., `PILOT-VID-001`). Drive `file_id` values reside exclusively in `resource_catalogue_private.resource_sources` and are fetched server-side via `public.nl_private_storage(uuid)` (granted only to `service_role`).
2. **Short-Lived Capabilities:** `issueDriveCapability()` issues a 120-second HMAC-SHA256 token bound to `userId`, `resourceId`, `code`, and `operation` (`watch`, `read`, `download`). Renewal is handled via `/api/v1/resources/:code/capability/renew`.
3. **PDF Dual-Path Delivery:** `/api/v1/media/pdf/:code` checks `private_storage_reference.file_id` first; if present (like `PILOT-PDF-001`), it proxies from Google Drive via `proxyDriveMedia()`. Otherwise, it falls back to in-memory `localMediaBytes` (`pdf-delivery.ts`), which is empty in production Workers—meaning **none of the 727 educational PDFs are currently deliverable from the cloud**.

---

## 2. Video Storage Audit (Google Drive)

### 2.1 Verified Inventory & Supabase Mapping
- **Supabase `resource_catalogue_private.resources`:**
  - `1,937` educational videos (`storage_provider = 'google_drive'`, `is_published = false`, `download_allowed = false`, `distribution_rights_status != 'verified_approved'`).
  - `1` pilot video (`PILOT-VID-001`, `is_published = true`, `download_allowed = true`, `file_id = 1x2xZ4VBhgkQ52JyjIHBJ_06-BsV8lv95`).
  - `1,938` distinct `file_id` values in `resource_sources` (no broken or missing DB mappings).
- **Google Drive Snapshot (`NeverLost_Recovery/LV02B8_DRIVE_RENAME/drive_inventory.private.json`, observed `2026-12-10T12:54:32.701260+00:00`):**
  - **Root Folder ID:** `1EM7MUUZnFURqDWkKXOw5iUQJtbq6alGj`
  - **Total Entries:** `1,961` (**24** `application/vnd.google-apps.folder` + **1,937** `video/mp4` files)
  - **Folder Breakdown:**
    - `N1`: **820** videos
    - `N2`: **601** videos
    - `N3`: **516** videos
  - **Size Metrics:**
    - Total size: **210,336,513,804 bytes** (**195.8911 GiB** / **210.3365 GB**)
    - Minimum file size: **11,225,810 bytes** (~10.71 MiB)
    - Maximum file size: **1,352,429,160 bytes** (~1.26 GiB)
    - Average file size: **108,588,804 bytes** (~103.56 MiB)
  - **Trashed files:** `0`
  - **MIME type:** `1,937 / 1,937` confirmed `video/mp4`.

### 2.2 Duplicate Videos Found
Although all **1,937** Drive `file_id`s are distinct, MD5 analysis of `drive_inventory.private.json` identified **1,934 unique MD5s** and **3 exact duplicate pairs** (6 files; 3 extra copies totaling **247,659,141 bytes / ~236.19 MiB**):

| MD5 Checksum | Size (Bytes) | Copy 1 | Copy 2 |
| :--- | ---: | :--- | :--- |
| `9c073f59060e1d073740739fbf298481` | 63,956,016 | `N2/reading/1397.mp4` (`1KThyQAM0zMHKOipbxnhcSXYRyaQl45GG`) | `N1/reading/729.mp4` (`1m5c9YrEur4N8Tp6k3cCOika7LhqyOYNm`) |
| `8ad30fe9e256a1cf05b974fe33060ac9` | 120,207,193 | `N2/reading/1396.mp4` (`1v8vkcVY3OYb6PNoVZi0RcxoXvC81e69H`) | `N1/reading/728.mp4` (`1tXWOckYaNsUIpUwhGR1SlfgtrMdrnDG8`) |
| `1e7d3a1c853a484b880dbd95210182b6` | 63,495,932 | `N2/reading/1395.mp4` (`10B8By9BlgNo1xTTPs9jUX-aQM7i1FVWW`) | `N1/reading/727.mp4` (`1VXgn3zY3Z-5UEc32s_d6Dop8f9v1UU8H`) |

### 2.3 Service Account Permissions & Live Verification Results
- **Service Account:** `neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com` (scope: `https://www.googleapis.com/auth/drive.readonly`).
- **Live Permission Scope:** Granted **Viewer** access to the educational video folder (`1,937 / 1,937` videos accessible with `capabilities.canDownload = true`, `0` missing `404`, `0` inaccessible `403`, `0` trashed) plus the `2` pilot files (`PILOT-VID-001`, `PILOT-PDF-001`). **Privacy Note:** 3 unrelated personal/financial PDFs (`SIT_Invoice_THUSHAN THEEKSHANA .pdf`, `海外送金案内(みずほ)日本語.pdf`, `【ラトゥーナヤカゲ　トゥシャーン】海外送金_銀行提出書類.pdf`) are also visible to the service account inside the shared scope and should be unshared or moved out.
- **Live Metadata & Mapping Validation:** All `1,937` videos matched `video/mp4`, exact byte size (`210,336,513,804` bytes), MD5 checksums (`0` mismatches vs snapshot), and Supabase `resource_catalogue_private.resource_sources` `file_id` mappings (`MD5: 19f53ec490591fc382291d59af4726ad`).
- **Live Streaming, Range Requests, Seeking & Token Renewal:**
  - **Live Educational Video Range Tests:** Sampled **9** diverse videos across `N1`, `N2`, and `N3` (ranging from `11,225,810` B to `1,352,429,160` B). **9 / 9** returned `HTTP 206 Partial Content` on `Range: bytes=0-1023` (all with valid MP4 `ftyp` header) and `HTTP 206` on `Range: bytes=1048576-1049599` (1 MiB seek offset).
  - **Code & Unit Tests (Verified):** `apps/api/tests/drive-auth.test.ts` and `media-drive.test.ts` (**58/58 passing** Vitest suite) verify JWT assertion signing, 5-minute pre-expiry token caching, concurrent refresh coalescing, 401 cache-clear + single retry, HTTP `206` range forwarding, `Accept-Ranges: bytes`, and sanitized error responses.

---

## 3. PDF Storage Audit (Local & Cloud)

### 3.1 Verified Local Filesystem Scan (`C:\Users\Thushan\Desktop\PDF`)
A live, read-only Python scan hashed every `.pdf` file on disk and verified `%PDF-` magic headers:

- **Exact Location:** `C:\Users\Thushan\Desktop\PDF\Library` (all 808 PDFs reside under `Library\`; `PDF\` also contains 57 non-PDF metadata/tooling files: 43 `.json`, 6 `.jsonl`, 4 `.py`, 2 `.sqlite`, 1 `.lock`, 1 `.zip`).
- **Physical File Count:** **808** `.pdf` files
- **Total Physical Size:** **13,660,063,436 bytes** (**12.7219 GiB** / **13.6601 GB**)
- **Unique SHA-256 Hashes:** **727**
- **Unique Storage Size (1 copy per hash):** **10,844,823,824 bytes** (**10.1000 GiB** / **10.8448 GB**)
- **Exact Duplicates:** **74** duplicate hash groups, **81** extra copies (stored in `Library\Exact_Duplicates`), occupying **2,815,239,612 bytes** (**2.6219 GiB** / **2.8152 GB**)
- **Readability & Header Integrity:**
  - Zero-byte files: **0**
  - Missing `%PDF-` header: **0**
  - Unreadable files: **0**

#### Folder Breakdown (`C:\Users\Thushan\Desktop\PDF\Library`)
| Subfolder | Files | Size (Bytes) | Size (GiB) |
| :--- | ---: | ---: | ---: |
| `JLPT` | 276 | 7,396,137,361 | 6.8882 |
| `Exact_Duplicates` | 81 | 2,815,239,612 | 2.6219 |
| `Japanese_Language` | 240 | 2,269,927,941 | 2.1140 |
| `Unknown` | 31 | 383,747,400 | 0.3574 |
| `A_Level_Japanese` | 30 | 194,033,828 | 0.1807 |
| `Employment` | 58 | 137,881,337 | 0.1284 |
| `SSW` | 7 | 93,994,673 | 0.0875 |
| `Japanese_Culture` | 2 | 79,567,688 | 0.0741 |
| `Literature` | 13 | 78,634,122 | 0.0732 |
| `Technical_Review` | 3 | 76,523,513 | 0.0713 |
| `JFT_Basic` | 41 | 66,539,382 | 0.0620 |
| `O_Level_Japanese` | 16 | 19,304,999 | 0.0180 |
| `Daily_Life` | 1 | 17,147,689 | 0.0160 |
| `Educational_Guides` | 3 | 11,228,188 | 0.0105 |
| `EJU` | 3 | 10,858,169 | 0.0101 |
| `Other` | 3 | 9,297,534 | 0.0087 |
| **Total** | **808** | **13,660,063,436** | **12.7219** |

### 3.2 Supabase Matching & Known Corrupted / Flagged PDFs
- **Supabase Match:** **727 / 727** unique SHA-256 hashes in `master_pdf_catalogue.json` and `resource_catalogue_private.resource_sources` match the live disk scan (**0** missing, **0** unregistered). All 727 have `path` starting with `Library/` and `storage_provider = 'local_filesystem'`. **74** records track `duplicate_paths` in JSONB.
- **Cloud Storage Check:** **0** of the 727 educational PDFs exist in Supabase Storage (`storage.buckets` = `[]`, `storage.objects` = `0`) or Google Drive (only `PILOT-PDF-001` is in Google Drive).
- **Corrupted / Review-Flagged PDFs (`pdf_review_queue.csv`):**
  - **1 Open Error (`OPEN_ERROR: FileDataError`):** `JP-000670` (`Library/Technical_Review/Open_Error/JP-000670 - 必ずできる！ 「読解」 N2 JLPT Reading Practice.pdf`) — has a valid `%PDF-` header on disk but fails PDF parser stream/xref decoding.
  - **2 Repaired on Open (`REPAIRED_ON_OPEN`):** `JP-000430` (`JP-000430 - N3 2018-12.pdf`) and `JP-000591` (`JP-000591 - Usborne First Thousand Words in Japanese.pdf`).
  - **5 Pending Review (`pending_review`):** `JP-000723`, `JP-000724`, `JP-000725`, `JP-000726`, `JP-000727` (plus 1 historical content-match pair `JP-000726` / `JP-000305` and 4 possible-duplicate pairs noted in `pdf_catalogue_validation.json`).

---

## 4. Infrastructure, Quotas & Security Audit

### 4.1 Cloudflare Worker (`neverlost-japan`)
- **Configuration (`apps/api/wrangler.jsonc`):**
  - `ENVIRONMENT`: `production`, `AUTH_MODE`: `supabase`, `DEV_EXPOSE_CATALOGUE_METADATA`: `false`
  - Rate limit binding `API_RATE_LIMIT`: **120 requests / 60 seconds** per key.
  - Static SPA assets served via `ASSETS` binding (`run_worker_first: ["/api/*"]`), so frontend page loads do **not** consume Worker invocations.
- **Cloudflare Free Tier Limits:**
  - **100,000 Worker requests / day** (resets daily UTC).
  - **10 ms CPU time / invocation** (I/O wait time while streaming `fetch()` from Google Drive does *not* count toward CPU time, only JS execution, crypto HMAC/JWT signing, and JSON parsing).
  - **6 concurrent outbound `fetch()` connections** per invocation (streaming 1 Drive response uses 1 connection).

### 4.2 Supabase (`fixllwlkekxmdowhxhad`, Tokyo `ap-northeast-1`)
- **Database:** Postgres 17.12, **26 MB** used out of **500 MB** Free Tier limit (headroom: 474 MB).
- **Auth:** **50,000 MAU** Free Tier limit.
- **Egress:** **5 GB uncached egress + 5 GB cached egress / month** on Free Tier.
- **Storage:** **1 GB** Free Tier, **50 MB** max file upload size; **currently unused (0 buckets)**.

### 4.3 Google Drive API Quotas
- **Published Quota:** `12,000` queries per minute per project (`defaultPerMinutePerProject` — observed directly in `gdrive` error output).
- **Storage:** **15 GB** free per standard consumer Google account (shared with Gmail & Photos). Note: the 195.89 GiB video collection already resides on the owner's Google Drive account; the 10.84 GB unique PDFs fit within a **15 GB** free Google account if separated from Gmail/Photos or split cleanly.
- **Egress:** Google documents a 1 TiB/day download threshold (historically unenforced per Google docs, though burst/abuse throttles can trigger `403 downloadQuotaExceeded` on heavily shared consumer files).

### 4.4 Security Findings
1. **Strengths (Verified):**
   - `private_storage_reference` is isolated in `resource_catalogue_private` and accessed only via `SECURITY DEFINER` RPC `public.nl_private_storage(uuid)` restricted to `service_role`.
   - `drive_file_id` is never exposed to clients; `apps/api/src/lib/env.ts` blocks `AUTH_MODE=synthetic` and `DEV_EXPOSE_CATALOGUE_METADATA=true` in production.
   - Live Worker headers include `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Cross-Origin-Resource-Policy: same-site`.
   - `MEDIA_CAPABILITY_SECRET` enforces 120-second HMAC-SHA256 grants bound to `userId` + `resourceId` + `operation`.
2. **Risks & Gaps:**
   - **No Rights Clearance:** All 2,664 educational resources have `distribution_rights_status != 'verified_approved'` and remain unpublished. Publishing without rights clearance is a legal/copyright risk.
   - **Account Status Recheck on Range Requests:** Every `/media/drive/:code` and `/media/pdf/:code` request calls `repository.accountById(capability.userId)` against Supabase. Under heavy video seeking (e.g., 50+ range requests per user session), this multiplies Supabase DB RPCs and uncached egress.
   - **In-Memory Google Token Cache:** `cached` token in `drive-auth.ts` is per-Cloudflare-isolate. Cold starts or multi-POP traffic (e.g., Tokyo `NRT` + Colombo `CMB`) will mint separate OAuth2 tokens, though well within Google's token endpoint limits.

---

## 5. Performance & Monthly Cost Estimates (50 / 150 / 500 DAU)

**Modeling Assumptions (Estimates, 30-day month):**
- **Session profile per DAU:** 30% watch video (avg 1.0 hr/day at 1.5 Mbps ≈ 675 MB/viewer/day; ~30 range requests/hr) and 40% read/download PDFs (avg 1.5 PDFs/day at 12 MB ≈ 18 MB/reader/day; ~3 range requests/PDF).
- **App API calls:** 20 API calls/DAU/day (auth, catalogue search, capability issue/renew).
- **Supabase uncached egress:** ~4 KB avg JSON payload per API/media-auth DB call.

| Metric | 50 DAU | 150 DAU | 500 DAU | Free-Tier Ceiling |
| :--- | ---: | ---: | ---: | :--- |
| **Daily Video Viewers** | 15 | 45 | 150 | — |
| **Video Bandwidth / Day** | 10.1 GB | 30.4 GB | 101.3 GB | ~1,000 GB/day (Drive) |
| **Video Bandwidth / Month** | 304 GB | 911 GB | 3,038 GB | Unmetered on CF Worker |
| **PDF Bandwidth / Month** | 10.8 GB | 32.4 GB | 108.0 GB | — |
| **Worker Requests / Day** | ~1,510 | ~4,530 | ~15,100 | **100,000 / day** |
| **Google Drive API Calls / Day** | ~510 | ~1,530 | ~5,100 | **12,000 / min** |
| **Supabase DB Calls / Month** | ~90,600 | ~271,800 | ~906,000 | Unmetered RPCs |
| **Supabase Egress / Month** | ~0.36 GB | ~1.09 GB | ~3.62 GB | **5 GB uncached / mo** |
| **Est. Monthly Cost (Recommended)** | **¥0** | **¥0** | **¥0** | **¥0** |

> [!WARNING]
> **500 DAU Bottlenecks:** At 500 DAU, **Supabase 5 GB uncached egress** (~3.62 GB modeled, leaving thin margin if users browse large catalogue pages) and **Google Drive consumer throttling** (~101 GB/day video egress) are the first limits to watch. Keeping `pageSize` small and adding short-lived edge/in-isolate caching for published catalogue queries will keep 500 DAU at **¥0**.

---

## 6. Storage Solution Comparison

| Criteria | Google Drive (Private + CF Worker Proxy) | Cloudflare R2 (Standard) | Supabase Storage (Free / Pro) | Backblaze B2 / Others |
| :--- | :--- | :--- | :--- | :--- |
| **Free Storage Capacity** | **15 GB** free per consumer account (videos already hosted in owner's 195.89 GiB Drive) | **10 GB-month** free (requires payment method / billing activation) | **1 GB** free (Pro: $25/mo for 100 GB) | **10 GB** free (B2); 1 GB/day free egress |
| **Speed in Japan (Tokyo)** | Fast (~10–30 ms to `NRT` Worker + Google Tokyo POP) | Very fast (~5–15 ms native R2 binding at `NRT`) | Fast (`ap-northeast-1` Tokyo), but 5 GB egress cap | Slower (US/EU regions; egress fees) |
| **Speed in Sri Lanka (Colombo)** | Good (~40–80 ms via Cloudflare `CMB` + Google regional POPs) | Very fast (Cloudflare `CMB` edge) | Moderate (~100–140 ms to Tokyo `ap-northeast-1`) | High latency (~180–250 ms) |
| **Bandwidth / Egress Limits** | No explicit monthly GB cap (1 TiB/day threshold unenforced per docs; burst throttles possible) | **Free internet egress** (0 $/GB), 10M Class B reads/mo free | **5 GB** uncached + **5 GB** cached/mo (Free) | **1 GB/day** free (3× storage cap on free tier) |
| **API Quotas** | 12,000 req/min/project; JWT token exchange | 1M Class A + 10M Class B/mo free | 50 MB max file size on Free | 2,500 Class C calls/day free |
| **Security** | High when proxied via Worker (`drive.readonly` + 120s HMAC) | High (private bucket + Worker binding or presigned URL) | High (RLS + signed URLs) | High (private bucket + signed URLs) |
| **Monthly Cost (195.89 GB Vid + 10.84 GB PDF)** | **¥0** (existing video Drive + 15 GB free Drive for PDFs) | **~$3.20–$3.95/mo** (~¥480–¥600) + billing required | **$25+/mo** (Pro + ~107 GB overage ≈ $27+/mo) | **~$1.25/mo** storage + egress |

---

## 7. Recommended Architecture (Target: ¥0 / Month)

**Recommendation:** **Cloudflare Worker Proxy (`neverlost-japan`) + Private Google Drive Storage** (keep all 1,937 videos in the existing Google Drive; store the 727 deduplicated PDFs in a dedicated private Google Drive folder on a 15 GB free Google account, keeping 4.16 GB headroom).

### Why This Wins at ¥0
1. **Zero Migration Cost & Zero Billing Activation:** Avoids Cloudflare R2's 10 GB free cap (which the 10.84 GB PDF set already exceeds by 0.84 GB) and avoids putting a credit card on file.
2. **Already Built & Pilot-Verified:** `apps/api/src/media/drive-auth.ts`, `drive-delivery.ts`, and `/api/v1/media/pdf/:code` already support `file_id` proxying from Google Drive with HTTP `206` range requests, seeking, and 120s capability renewal.
3. **Low Latency in Both Japan & Sri Lanka:** Cloudflare Workers terminate TLS at `NRT` (Tokyo) and `CMB` (Colombo), while Google Drive fetches from nearby Google Cloud POPs.

---

## 8. Step-by-Step Implementation Plan

> [!NOTE]
> Execute these steps **only** after explicit owner approval and distribution-rights verification. Do not publish unverified resources.

1. **Resolve Content & File Integrity Issues (Local, Offline):**
   - Inspect and repair or replace `JP-000670` (`OPEN_ERROR: FileDataError`) and verify `JP-000430` and `JP-000591` (`REPAIRED_ON_OPEN`).
   - Decide on the 3 duplicate video MD5 pairs (`1397/729`, `1396/728`, `1395/727`) and the 5 `pending_review` PDFs (`JP-000723`–`JP-000727`).
2. **Prepare Dedicated Private Google Drive PDF Folder (¥0):**
   - Create a private folder (e.g., `NeverLost-Japan-PDFs`) on a clean 15 GB free Google Drive account (10.84 GB unique PDFs leaves ~4.16 GB free).
   - Upload **only the 727 unique SHA-256 PDFs** (exclude the 81 files in `Exact_Duplicates` to save 2.62 GiB).
   - Share **only** `NeverLost-Japan-PDFs` (and the approved video folders) with `neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com` as **Viewer** (never Public).
3. **Update Supabase Storage References (Controlled Migration):**
   - For each uploaded PDF, add `"file_id": "<drive_file_id>"` to `resource_catalogue_private.resource_sources.private_storage_reference` (preserving `sha256` and `path`).
   - Set `storage_provider = 'google_drive'` (or keep `local_filesystem` — `/api/v1/media/pdf/:code` already checks `file_id` first!).
4. **Harden Worker Caching & Rate Controls:**
   - Add short-lived in-isolate caching (e.g., 60s) for `accountById` status checks or catalogue filter queries to keep Supabase uncached egress well below 5 GB/month at 500 DAU.
   - Verify `API_RATE_LIMIT` (120 req/min) handles rapid PDF.js / HTML5 video seeking without false-positive 429s.
5. **Gradual Rights-Cleared Rollout:**
   - Flip `distribution_rights_status = 'verified_approved'`, `publication_eligible = true`, and `is_published = true` **only** for rights-cleared batches.
   - Keep `download_allowed = false` unless explicitly authorized per resource.
   - Run full E2E verification (`206` range requests, seeking, capability renewal, guest `401`, banned `403`) on each batch.
