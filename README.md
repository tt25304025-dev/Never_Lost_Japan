# Never Lost Japan — Japanese Learning Platform for Sri Lankan Learners (TypeScript, React, Hono)

**Never Lost Japan** is a mobile-first Japanese learning platform built for Sri Lankan learners, with a TypeScript React + Vite frontend, a Hono API on Cloudflare Workers, and JLPT learning-resource catalogue and search features. Developed by Thushan Rathnayaka, a Sri Lankan software student in Japan.

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white) ![Hono](https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white) ![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)

> **Status: in active migration (V1).** Default branch: `migration/v1-hono-vite`. Hono API and React + Vite UI implemented and verified locally and on a temporary Cloudflare preview; permanent deployment, live Supabase/OAuth, and real media distribution rights still pending owner configuration. No permanent live URL is claimed here yet.

## What is Never Lost Japan?

A Japanese learning web platform aimed at Sri Lankan learners, including JLPT learners. It organises learning resources into a searchable catalogue with student/admin access flows. The V1 architecture serves the React SPA and Hono API from the same Cloudflare Worker origin: non-API paths go to static assets, `/api/` paths go to the Hono app.

## Project summary

| Field | Detail |
|---|---|
| Project | Never Lost Japan (`Never_Lost_Japan`) |
| Author | Thushan Rathnayaka — Sri Lankan software student in Japan |
| Purpose | Mobile-first Japanese learning platform for Sri Lankan learners, JLPT resource discovery |
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 4, React Router 7 (`apps/web-vite`) |
| Backend | Hono 4, TypeScript, Zod, Cloudflare Workers (`apps/api`) |
| Data / auth | Supabase (live wiring pending) |
| Legacy | Next.js 16 app in `apps/web` — reference only |
| Status | V1 migration; permanent production deployment pending |

## Features

- **JLPT resource catalogue** with teaching-order fields and pending-review flags.
- **Search**, including Japanese title search.
- **Role-based access states** — approved / pending / banned / admin.
- **Admin tools** — admin APIs and admin UI page.
- **Mobile-first UI** with PWA tooling (`vite-plugin-pwa`).
- **Same-origin deployment** — one Worker serves SPA assets and `/api/` routes.
- Real video/PDF distribution is **not** published and waits on distribution-rights confirmation.

## Architecture

```mermaid
flowchart LR
    Learner[Japanese learner browser] --> Worker[Cloudflare Worker entry]
    Worker --> Assets[Static assets React Vite SPA]
    Worker --> Api[Hono API]
    Api --> Routes[Routes v1 and legacy]
    Routes --> Services[Services and repositories]
    Services --> Supabase[Supabase Postgres and Auth planned]
    Legacy[Next js reference apps web] -. reference only .-> Assets
```

## Tech stack

| Area | Technology |
|---|---|
| Language | TypeScript 5 |
| Frontend | React 19, React Router 7, Framer Motion, Lucide, Video.js |
| Build | Vite 7, Tailwind CSS 4 |
| Backend | Hono 4, Zod 4 |
| Runtime | Cloudflare Workers, Wrangler 4 |
| Database / auth | Supabase JS client (live wiring pending) |
| Tests | Vitest 3 (API) |

## Project structure

```text
Never_Lost_Japan/
├── apps/
│   ├── api/        # Hono API on Cloudflare Workers
│   ├── web-vite/   # Active React + Vite frontend
│   └── web/        # Legacy Next.js reference
├── tools/content-manager/
├── docs/
├── archive/legacy-runtime/
└── package.json    # npm workspaces
```

## How to run locally

Prerequisites: Node.js and npm. Check `.env.example` files; live Supabase/OAuth wiring is not complete.

```bash
git clone https://github.com/tt25304025-dev/Never_Lost_Japan.git
cd Never_Lost_Japan
npm install
npm run dev:api   # Terminal 1 — Hono API, port 8787
npm run dev:web   # Terminal 2 — React + Vite frontend
```

Other scripts: `npm run build:web`, `npm run build:api`, `npm test`, `npm run typecheck`.

## FAQ

### Who is Never Lost Japan for?
Sri Lankan learners studying Japanese, including JLPT learners.

### Is it live in production?
Not permanently yet — temporary preview verified; permanent deployment, live Supabase/OAuth and media rights pending.

### Does it include real JLPT videos or textbook PDFs?
No. Real media stays unpublished until distribution rights are confirmed; commercial textbook/course material must not be redistributed through this project.

## Author

Built by **Thushan Rathnayaka**, a Sri Lankan software student in Japan.
- GitHub: https://github.com/tt25304025-dev
- Website: https://thushanrathnayaka.com

## Licence

No licence specified yet.
