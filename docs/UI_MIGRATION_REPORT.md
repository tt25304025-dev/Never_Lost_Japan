# LV-02A — UI migration report

Completed 8 December 2026.

## Paths and copy scope

| Item | Path |
| --- | --- |
| Original project | `C:\Projects\nihongomori` |
| Source frontend | `C:\Projects\nihongomori\UI\neverlost-japan` |
| Source design references | Seven PNGs directly under `C:\Projects\nihongomori\UI` |
| New workspace | `C:\Projects\neverlost-japan` |
| Frontend copy | `apps/web` |
| Design reference copy | `docs/design-reference` |

The requested destination did not exist at preflight. Each destination file was created with overwrite protection. The frontend copy includes `app/`, `components/`, `public/`, `lib/`, both npm manifests, and the original Next.js, TypeScript and PostCSS configuration. This includes `app/globals.css` and `next-env.d.ts`. The root README, root gitignore and this report were authored for the new workspace.

## Copy counts and SHA-256 verification

| Copied content | Files | Bytes | SHA-256 matches |
| --- | ---: | ---: | ---: |
| Frontend | 110 | 47,369,102 | 110 |
| Original design reference PNGs | 7 | 12,304,208 | 7 |
| **Total** | **117** | **59,673,310** | **117** |

Every destination file matched the SHA-256 of its corresponding source. This includes the routes, components, styles, public assets and reference images that define the visual baseline. Visual preservation was checked by content comparison.

Before and after the copy, recursive snapshots of the original project matched across 5,177 files and 406 directories. The comparison covered relative paths, file sizes, last-write times and per-file SHA-256 hashes. The original project remained unchanged.

## Excluded files and folders

- Environment files including the frontend `.env.local` and platform `.env.example`, credentials, keys and other secret files.
- `node_modules/`, `.next/`, `dist/`, `build/`, `.git/`, `tsconfig.tsbuildinfo`, logs and caches.
- The Express app in `neverlost-backend/` and the platform tree, including Spring Boot, Docker and Compose files, MySQL settings, the Nginx configuration and platform docs.
- `New folder/VideoTools`, `New folder/yt-dlp`, `japanvitta/`, its download script and materials, and the legacy root and platform launchers.
- PDFs, video files and downloaded archives. Starter SVGs and candidate unused assets within the requested `public/` did carry over with that directory.
- Frontend `AGENTS.md`, `CLAUDE.md`, the original README and original gitignore were outside the runtime allowlist.

## Security and media scan

- The copied text scan found no hardcoded credential values or private media URLs. It checked common key and token signatures, private-key markers, credential assignments and URL userinfo. The lockfile resolves packages from the public npm registry.
- `LessonPlayer.tsx` uses a `videoUrl` from the lesson API response directly in a native video element. Playback and the visibility of URLs returned by the legacy service remain unverified.
- `lib/auth.ts` stores access and refresh tokens in browser local storage. Scripts running on the same origin can read those values.
- The root layout references public Google Fonts endpoints for Cinzel Decorative, Cinzel and Inter. The browser needs access to those endpoints to load the original hosted fonts.

## Legacy API dependencies

| Frontend area | Legacy contract | Default |
| --- | --- | --- |
| JLPT lists, courses, lessons, and dashboard course data | Express `/api/jlpt/:level`, `/api/course/:level/:courseSlug`, and `/api/lesson/:level/:courseSlug/:lessonId` | `http://localhost:4000` |
| Login, registration and token refresh helper | Spring Boot `/api/v1/auth/login`, `/api/v1/auth/register`, and `/api/v1/auth/refresh` | `http://localhost:8080` |

Both clients accept the same browser-visible `NEXT_PUBLIC_API_URL` override despite having different default services. The destination contains no environment file or backend connection setup. Verification installed dependencies and ran the build in a temporary directory without launching a legacy service.

## Imports and asset findings

- All static project-local imports in `app/`, `components/` and `lib/` resolved. Literal `/images/` references resolved under `public/`. The copied `next-env.d.ts` references generated files under `.next/`; Next.js regenerated its route declarations during the build.
- Five scaffold SVGs had no source references: `file.svg`, `globe.svg`, `next.svg`, `vercel.svg` and `window.svg`.
- Six image variants had no literal references: `icon_driving.png`, `icon_japanese.png`, `icon_jobs.png`, `icon_life.png`, `icon_schools.png` and `icon_visa.png` under `public/images/`. No exact duplicate files were found in `public/`. Several referenced category PNGs are about 3 MB each.

## Unused and duplicate UI component candidates

The static import scan found no incoming references for the following paths under `apps/web/components/`:

- `video/VideoJsPlayer.tsx`. The active lesson player uses a native video element.
- `japanese/jlpt-n1/LessonCard.tsx`. The N1, N2 and N3 list routes use the shared card in `japanese/jlpt-n3/`.
- `japanese/jlpt-n1/chapter/ChapterAccordion.tsx` and `japanese/jlpt-n1/chapter/CourseHeroCard.tsx`. The active course routes use their counterparts in `japanese/jlpt-n3/`.

`japanese/jlpt-n1/BottomNav.tsx` and `japanese/jlpt-n1/chapter/BottomNav.tsx` have identical SHA-256 hashes. Both have callers. The root, Japanese, creator and JLPT search bars also have overlapping UI and are candidates for a later comparison. All components and assets were retained.

## Remaining blockers

- In a clean temporary copy, `npm ci --ignore-scripts --no-audit --no-fund` succeeded. `npm run build` on Next.js 16.2.9 passed compilation and type checking, then exited during `/login` prerendering because `useSearchParams()` has no Suspense boundary.
- Login, registration, dashboard course data, and API-backed JLPT content and playback require legacy API responses to exercise the complete flows. These flows were inspected statically.

## Readiness for Vite migration

The workspace is ready to serve as the source baseline for a later Vite migration. A standalone Vite runtime will need equivalents for App Router routes, nested layouts, dynamic segments, metadata and viewport settings, `next/link`, `next/image`, `next/navigation`, the `@/` alias, Tailwind/PostCSS processing and browser environment handling. A visual check against the reference PNGs and local fixtures for the backend-dependent screens would establish parity. The current Next.js production build remains blocked at `/login`.
