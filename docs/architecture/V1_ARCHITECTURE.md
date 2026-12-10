# Never Lost Japan V1 Architecture

## Active runtime

```
Browser (React + Vite SPA)
        │
        ▼
Cloudflare Worker (Hono)
  /api/*  → API routes
  /*      → Static assets (SPA fallback)
        │
        ▼
In-memory catalogue (slim + synthetic mocks)
Optional future: Supabase Postgres + Auth
```

## Replaced (archived / inactive)

| Legacy | Status |
| --- | --- |
| Express catalogue (`neverlost-backend`) | Replaced by Hono legacy-compatible routes |
| Spring Boot LMS + MySQL | Replaced by Hono authz + future Supabase |
| Next.js App Router UI | Migrated to `apps/web-vite` (original Next kept as reference) |

## Auth states

Guest → Authenticated → Pending eligibility → Approved / Banned / Administrator

## Media

Deny-by-default. Synthetic provider enabled for demos. Google Drive provider interface present but disabled until rights authorization.

## Data

- Full private catalogue: local recovery only (2664 resources)
- Worker bundle: slim teaching metadata + published synthetic mocks
- Import script: `apps/api/scripts/import-catalogue.mjs` (dry-run by default)
