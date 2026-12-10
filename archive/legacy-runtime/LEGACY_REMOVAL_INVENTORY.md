# Legacy removal inventory

## Removed from active application runtime

| Component | Decision | Replacement |
| --- | --- | --- |
| Express `neverlost-backend` | REPLACE | Hono legacy routes `/api/jlpt`, `/api/course`, `/api/lesson`, `/api/health` |
| Spring Boot platform | REPLACE | Hono `/api/v1/*` + synthetic/Supabase auth |
| MySQL / Flyway | REPLACE | Supabase PostgreSQL migrations (ready; live apply blocked) |
| Next.js App Router as active UI | REPLACE | `apps/web-vite` React + Vite SPA |
| Public unauthenticated media file serving | REMOVE | Deny-by-default media providers |
| Learner progress / enrollment auto-grant | REMOVE (plan) | Not implemented in V1 |
| Default seeded Spring admin credentials | REMOVE | Synthetic local users only; production requires Supabase |

## Retained as reference / backup (not active)

- `apps/web` — original Next.js UI reference
- `C:\Projects\nihongomori\*` — original legacy roots (outside this repo)
- `NeverLost_Recovery/` — local-only recovered catalogues (gitignored)

## Not deleted

Recovery backups, Drive rename journals, private catalogues, and original media remain untouched.
