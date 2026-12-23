# Never Lost Japan V1 — Final Report
# අවසාන වාර්තාව

**Date:** 10 December 2026  
**Completion (local + preview):** ~85%  
**Production-ready with live Auth/DB/media rights:** ~45% (blocked on external setup)

---

## URLs

| Item | Value | Status |
| --- | --- | --- |
| Frontend + API (same origin preview) | https://neverlost-japan.longing-lentil.workers.dev | **PRODUCTION VERIFIED** (temporary claim account) |
| Health | https://neverlost-japan.longing-lentil.workers.dev/api/v1/health | **PRODUCTION VERIFIED** |
| Claim Worker into your Cloudflare account | https://dash.cloudflare.com/claim-preview?claimToken=2tkEKIHBgE1_Ah1AL79rvWQLZ74VLgBOLBaq6iHxrXM | **Claim within 60 minutes of deploy** |
| GitHub repo | https://github.com/tt25304025-dev/Never_Lost_Japan | Exists |
| Branch | https://github.com/tt25304025-dev/Never_Lost_Japan/tree/migration/v1-hono-vite | **IMPLEMENTED** |

සිංහල: Preview URL එකෙන් frontend සහ API එකම origin එකෙන් ක්‍රියා කරයි. Cloudflare account එකට claim කිරීමට ඉහත Claim URL භාවිත කරන්න.

---

## Status legend results

| Area | Status |
| --- | --- |
| Hono API + Workers build | **IMPLEMENTED** / **LOCALLY VERIFIED** / preview **PRODUCTION VERIFIED** |
| React+Vite UI (original look) | **IMPLEMENTED** / **LOCALLY VERIFIED** / preview **PRODUCTION VERIFIED** |
| Express-compatible catalogue routes | **IMPLEMENTED** / **LOCALLY VERIFIED** / preview **PRODUCTION VERIFIED** |
| Search (incl. Shinkanzen Master → 新完全マスター) | **IMPLEMENTED** / **LOCALLY VERIFIED** / preview **PRODUCTION VERIFIED** |
| Authz (approved / pending / banned / admin) | **IMPLEMENTED** / **LOCALLY VERIFIED** |
| Synthetic media access | **IMPLEMENTED** / **LOCALLY VERIFIED** |
| Google Drive secure playback | **BLOCKED** (interface present; rights + capability model pending) |
| Supabase Postgres project + migrations applied | **BLOCKED** (org at 2/2 free projects; migrations ready in repo) |
| Supabase Google OAuth | **IMPLEMENTED** in code paths / **BLOCKED** without V1 project + provider config |
| Admin APIs + UI page | **IMPLEMENTED** / **LOCALLY VERIFIED** (synthetic admin) |
| Full 2664 catalogue in Worker | **NOT IMPLEMENTED** in Worker bundle (slim 176 + 4 mocks); full fixture + import script ready locally |
| CI workflow | **IMPLEMENTED** (not yet run on GitHub Actions) |
| Permanent Cloudflare account deploy | **BLOCKED** until `wrangler login` / API token + claim |

---

## Test results (actual)

```
apps/api  vitest: 20 passed / 20
apps/api  tsc:    pass
apps/web-vite build: pass
apps/api wrangler dry-run: pass
Local http://127.0.0.1:8787 health/jlpt/search/me/spa: pass
Deployed preview health/jlpt/search/spa + private-leak check: pass
```

---

## Preserved

- Original dark/red/gold UI styling and navigation patterns
- Express contract fields used by JLPT pages
- 2664 resource identities in local public fixture / import script
- Teaching order fields
- Pending review flags preserved in catalogue data
- Recovery backups untouched (gitignored)

## Removed from active runtime

- Express and Spring Boot as active backends
- MySQL as active dependency
- Unauthenticated legacy media file serving
- Next.js as the active UI runtime (`apps/web` kept as reference)

---

## Remaining blockers

1. **Supabase:** Free project limit (2/2). Create/free a slot or upgrade, then apply `apps/api/migrations/001_init.sql` and run import with `SUPABASE_DB_URL`.
2. **Google OAuth:** Configure provider + callback on the V1 Supabase project; set Worker secrets and `VITE_SUPABASE_*`.
3. **Cloudflare permanent deploy:** Claim the temporary Worker or run `wrangler login` then `npm run build:web && npm run build -w @neverlost/api` then `npx wrangler deploy` from `apps/api`.
4. **Distribution rights:** Real videos/PDFs stay unpublished and inaccessible until owner authorizes.
5. **Git main merge:** Migration branch pushed; do not merge to `main` until owner reviews.

---

## Costs (estimate)

| Resource | Estimate |
| --- | --- |
| Cloudflare Workers + assets (preview/free) | $0 within free limits (~150 DAU planning target; media CDN not measured) |
| Supabase free project | $0 (slot unavailable until one project removed/upgraded) |
| Google Drive egress / sharing | Unknown — do not assume free tier covers full media |

---

## Local startup

```bash
# API (Workers)
npm install
npm run fixtures -w @neverlost/api   # needs local NeverLost_Recovery catalogue
npm run dev:api                      # http://127.0.0.1:8787

# Web (Vite, proxies /api → 8787)
npm run dev:web                      # http://127.0.0.1:5173
```

Synthetic login: use Local Student/Admin controls on the login page (`X-Test-User`).

## Deploy commands

```bash
npm run build:web
cd apps/api
npx wrangler login   # once
npx wrangler deploy
```

## Rollback

1. Cloudflare: redeploy previous Worker version / unclaim temporary preview.
2. Git: checkout previous commit on `migration/v1-hono-vite` or `main`.
3. UI fallback: run legacy `apps/web` (Next) against older API if required — not the active path.

---

## Sinhala summary / සාරාංශය

Never Lost Japan V1 සඳහා Hono backend සහ මුල් UI රැකගත් Vite frontend එකක් සාදා, Cloudflare temporary preview එකක deploy කර තහවුරු කර ඇත. සෙවුම, catalogue, synthetic auth/admin සහ ආරක්ෂක පරීක්ෂණ සාර්ථකයි. සැබෑ Google Drive මාධ්‍ය, Supabase දත්ත සමුදාය සහ Google login සඳහා owner configuration අවශ්‍යයි. සැබෑ සම්පත් තවම ප්‍රකාශනය නොකරයි.
