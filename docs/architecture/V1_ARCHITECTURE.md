# Never Lost Japan V1 architecture

The active frontend is the English React/Vite SPA in `apps/web-vite`. Japanese content titles remain in their source language. The active API is the Hono Worker in `apps/api`. Cloudflare Static Assets serves the frontend and falls back to the SPA for nested routes. `/api/*` runs through Hono on the same origin.

Production uses Supabase Auth for Google OAuth with PKCE and PostgreSQL-backed application repositories. The Worker reads current account status for protected requests. Development and local browser checks use synthetic accounts, fixture metadata and synthetic media. Production rejects synthetic configuration and requires distinct public and server credentials.

| Area | Runtime |
| --- | --- |
| Catalogue | Normalized search, stable codes, teaching order, filtering and pagination run against server-only PostgreSQL RPCs in production. The original 2,664-record private catalogue remains recovery input. |
| Access | Signed-in learners may be pending, approved or banned. The server checks approval and bans for protected requests. Administration requires the verified database administrator role. |
| Media | Publication eligibility, verified rights, current account status and provider capability are required. Downloads also require a per-resource opt-in. Real storage delivery is disabled pending rights and provider authorization. |
| Synthetic media | The local watch capability is scoped to a resource with an opaque two-minute grant and supports native MP4 range requests. The PDF reader and separate download grants use small fixtures. |
| Legacy | `apps/web` is a reference outside the active npm workspaces. Existing API route aliases support Vite. The archived Spring Boot, Express and MySQL application runtimes are inactive. |

Run `./scripts/v1.ps1 -Action Verify` for local release gates. The [recovery runbook](../production-readiness/DATABASE_RECOVERY.md) and [operations runbook](../production-readiness/OPERATIONS.md) describe hosted checks and rollback.
