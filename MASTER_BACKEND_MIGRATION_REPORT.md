# MASTER BACKEND MIGRATION REPORT
# ප්‍රධාන Backend සංක්‍රමණ වාර්තාව

**Date:** 10 December 2026  
**Workspace:** `C:\Projects\Never Lost Japan`

---

## Implemented functionality / ක්‍රියාත්මක කළ දේ

- Hono + TypeScript Cloudflare Worker API (`apps/api`)
- Legacy Express-compatible routes for the UI
- Versioned `/api/v1` public, authenticated, and admin APIs
- In-memory repositories seeded with slim catalogue + synthetic published mocks
- Search with NFKC / width / case normalization and aliases
- Deny-by-default media providers (synthetic enabled; Drive/PDF production disabled)
- Auth middleware: synthetic test users + Supabase JWT path
- PostgreSQL migration `apps/api/migrations/001_init.sql` with RLS
- Idempotent catalogue import script (dry-run verified for 2664)
- Vitest suite: **20/20 passed**
- Production Worker dry-run + temporary preview deploy verified
- Vite frontend integrated to same-origin `/api`

සිංහල: Express/Spring වෙනුවට Hono Worker API එකක් සක්‍රීයයි. UI සඳහා පැරණි catalogue contract රැකගෙන ඇත. සෙවුම සහ admin/authz ක්‍රියාත්මකයි.

## Preserved / සුරැකිණි

- Original frontend visual system (migrated to Vite)
- Resource UUIDs/codes/teaching order in fixtures and import path
- Pending review counts (7) in source catalogue
- Recovery directory not deleted

## Removed obsolete active pieces / ඉවත් කළ සක්‍රීය කොටස්

- Express and Spring Boot are no longer the active runtime in this repo
- MySQL runtime config is not part of the active app
- Public unauthenticated local MP4 serving is not carried forward

## Before / after architecture

**Before:** Next.js → Express(:4000) catalogue + Spring(:8080) password auth + MySQL  
**After:** Vite SPA + Hono Worker (same origin) → memory/Supabase-ready catalogue + synthetic/Supabase auth

## Actual test results

| Check | Result |
| --- | --- |
| Vitest | 20 passed |
| `tsc` API | passed |
| Vite production build | passed |
| Wrangler dry-run | passed |
| Local endpoints | passed |
| Preview deploy endpoints | passed |
| Private field leak scan on API responses | passed |

## Remaining blockers

- Supabase V1 project (free slot full)
- Permanent Cloudflare auth (`wrangler login`) / claim temporary Worker
- Google OAuth provider configuration
- Distribution rights for real media
- Optional GitHub push of migration branch

## Security validation

- Synthetic auth forbidden when `ENVIRONMENT=production`
- DEV catalogue metadata exposure forbidden in production env parse
- Private Drive IDs / filesystem paths not in API public views or committed slim/mocks
- Ban / pending / non-admin denied on protected routes (tested)
- Unpublished resources denied for media access (tested)

## Files changed (high level)

- `apps/api/**` — new backend
- `apps/web-vite/**` — new SPA
- `.github/workflows/ci.yml`
- `docs/architecture/V1_ARCHITECTURE.md`
- `archive/legacy-runtime/LEGACY_REMOVAL_INVENTORY.md`
- Root `package.json`, `.gitignore`
- Reports: this file + `NEVER_LOST_JAPAN_V1_FINAL_REPORT.md`

## Local startup

```bash
npm install
npm run fixtures -w @neverlost/api
npm run dev:api
npm run dev:web
```

## Rollback

1. Stop using Worker URL; revert git to pre-migration commit.
2. Run legacy stacks from `C:\Projects\nihongomori` if required (outside this repo).
3. Keep `apps/web` Next reference as UI fallback during transition.
