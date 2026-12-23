
# Never Lost Japan V1 · Frontend completion report

10 December 2026 · `migration/v1-hono-vite`

## English

### Completed pages and workflows

| Area | Local implementation |
| --- | --- |
| Home and navigation | Preserved the hero artwork, typography, dark red and gold palette, cards and fixed navigation. Connected the menu, search, profile, PDF library and course links. |
| JLPT N1, N2 and N3 | Existing level, course and lesson routes use Hono. Subject filters, section accordions, and previous and next lesson links use the catalogue’s teaching order. |
| Search, PDF library and resource details | Debounced searches use Japanese titles, English titles and existing aliases, and resource codes. The backend filters and paginates by level, type, category, subcategory and course. The browser receives the requested page and public filter options. |
| Login and account status | The existing Supabase client uses Google OAuth with PKCE, session restoration, token refresh and sign-out. The page shows pending, approved and banned states. Protected views use the status returned by Hono. Sri Lankan community eligibility uses the Google account review flow and collects no NIC numbers or identity documents. |
| Video player | Existing course player pages show title, section and lesson navigation. The client requests a watch grant and plays authorized test footage with native controls and fullscreen where supported. Video download is unavailable under the current API contract. |
| PDF reader | PDF.js loads on demand. It renders authorized PDFs with page count, previous and next page, page jump, zoom, fit width, fullscreen where supported, and a separate download grant. |
| Admin panel | Overview uses backend account and resource counts, daily active users and authorized video-open grants. Tabs cover paginated user search and status changes, Google eligibility, resource review and repair flags, publication and audit history. Removing Google eligibility leaves current approvals in place. The Users tab supplies a separate revoke action. |
| Error handling | Dedicated 403 and 404 routes, empty-state and loading messages, and feedback for validation, session expiry, denied access, missing resources, rate limits, server errors and unavailable network. |
| PWA | The generated manifest supplies 192px, 512px and maskable icons. The service worker caches the app shell and static public images. API paths and private media are excluded. |

The existing Next.js source and the original design references remain available. The active workspaces are now `apps/api` and `apps/web-vite`. Removed the obsolete password and registration screens, placeholder social controls, hardcoded engagement counts, progress and bookmark UI, and duplicate navigation. The old registration URL redirects to Google sign-in.

### Verification

- API typecheck and backend suite passed. The existing 29 tests include PostgreSQL checks that now run with migration 003 and exercise status counts, subcategory filtering and public facets.
- A clean `npm ci`, frontend typecheck and production build passed. The Playwright run passed **16 of 16 browser tests**, including the responsive and screenshot checks. It exercised the existing Hono app with controlled synthetic users and media, plus simulated damaged-PDF and rate-limit failures. Live Google OAuth and hosted Supabase remain unverified.
- The Chromium layout pass covered 320, 375, 390, 768, 1024, and 1440 px. Public, media and admin views were checked for horizontal overflow. The screenshots were compared with the supplied design references and original Next.js components. The image review prompted moving the PDF download above the reader and allowing longer lesson titles to wrap.
- The active production dependency audit reported zero findings. The full audit reported four moderate findings in the development-only Workbox, glob and minimatch chain. A targeted Vitest upgrade removed the critical findings in the active test tooling. The archived Next.js package and lockfile are outside the active installation. The production Worker dry-run and frontend bundle scan passed, including a separate build with dummy public OAuth configuration. The local Worker returned 401 for a guest media grant and served authorized synthetic PDF and WebM bytes for an approved test account. The scan checks for private catalogue fields, storage references and credential or local-auth markers. CI runs installation, typechecks, both frontend builds, backend tests, Playwright, the production audit and the browser-bundle scan. Hosted GitHub Actions has not been run.
- The responsive WebP derivatives use the original homepage artwork. The desktop derivative is 493,584 bytes and the mobile derivative is 197,892 bytes. The original image is 2,996,559 bytes. A local Chromium run measured 632 ms to first contentful paint and 896 ms to largest contentful paint, with 136,684 bytes of encoded same-origin JavaScript requested. [Measurement data](docs/frontend-verification/performance.json)

### Browser screenshots

[Desktop home](docs/frontend-verification/01-home-desktop.png) · [Mobile home](docs/frontend-verification/02-home-mobile.png) · [JLPT course list](docs/frontend-verification/03-jlpt-course-list.png) · [Lesson listing](docs/frontend-verification/04-lesson-listing.png) · [PDF library](docs/frontend-verification/05-pdf-library.png) · [Search](docs/frontend-verification/06-search-results.png) · [Video player](docs/frontend-verification/07-video-player.png) · [PDF reader](docs/frontend-verification/08-pdf-reader.png) · [Login](docs/frontend-verification/09-login.png) · [Account status](docs/frontend-verification/10-account-status.png) · [Admin dashboard](docs/frontend-verification/11-admin-dashboard.png) · [User management](docs/frontend-verification/12-user-management.png) · [Resource management](docs/frontend-verification/13-resource-management.png)

### Local startup

From the workspace root in PowerShell:

```powershell
npm ci
npm run build:web
npm run dev:api
# Separate terminal for the development frontend with local test accounts
npm run dev -w apps/web-vite -- --mode local-test
```

Open `http://localhost:5173`. Vite proxies API requests to port 8787. The four local account controls are available only in explicit `local-test` mode on loopback. The separate default build and Wrangler asset directory are production-only.

```powershell
npm run typecheck
npm test
npm run typecheck -w apps/web-vite
npm run build:web
npm run build:test -w apps/web-vite
npx playwright install chromium
npm run test:e2e -w apps/web-vite
npm run build:api
npm audit --omit=dev
```

To reproduce screenshots, set `$env:NL_SCREENSHOTS=(Join-Path (Get-Location) 'docs/frontend-verification')` before the Playwright command. Screenshots use synthetic account details only.

### Hosted integration and limitations

- Apply migration `003_frontend_queries.sql` after the two backend migrations on the authorized Supabase project. It adds service-only query support for resource filter options, subcategory filtering and account status totals. It leaves catalogue records untouched.
- When Google OAuth is configured, allow `/login` as a callback URL. Set the browser-safe `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` before a production build. Use the Worker secret store for the server key. A separate API origin needs `VITE_API_URL` and a matching CORS origin. [Google OAuth setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- Hosted Supabase capacity, Google provider configuration, permanent Cloudflare deployment, and content distribution and storage authorization remain external blockers. Real resources remain unpublished. The normal production build excludes synthetic sign-in controls.
- Chromium was the browser used for automation. Mobile Safari and native installation prompts were outside this local run. The login capture shows the local test configuration, where the Google button remains disabled until configured.
- The PDF viewer renders the visible page to a canvas. A PDF text layer, PDF annotation editing, and private offline media were outside the requested reader controls. A future authorized PDF provider will need to support browser access to its signed capability URL.
- Work remained on the existing branch and local workspace. No deployment, publication of real media, account provisioning, push, merge or spending took place.

## සිංහල

### සම්පූර්ණ කළ කාර්යය

- මුල් අඳුරු, රතු සහ රන් වර්ණ, අකුරු රටා, ඡායාරූප සහ මූලික පිටු සැලසුම රැකගෙන මුල් පිටුව, මෙනුව, JLPT N1/N2/N3 පාඨමාලා, කොටස් සහ පාඩම් සම්බන්ධ කළෙමු. පෙර සහ ඊළඟ පාඩම් සඳහා සම්පත් ලැයිස්තුවේ ඉගැන්වීම් අනුපිළිවෙළ භාවිත වේ.
- ජපන් සහ ඉංග්‍රීසි මාතෘකා, පවතින aliases සහ සම්පත් කේතවලින් සෙවිය හැකිය. JLPT මට්ටම, වර්ගය, කාණ්ඩය, උපකාණ්ඩය සහ පාඨමාලාව අනුව පෙරහන් යොදා ප්‍රතිඵල පිටු ලෙස ලබා ගත හැකිය.
- පවතින Supabase Google OAuth සේවාව මඟින් පිවිසීම, සැසිය නැවත ලබාගැනීම, token අලුත් කිරීම සහ ඉවත්වීම සම්බන්ධ කර ඇත. අනුමැතිය බලාපොරොත්තු වන, අනුමත සහ තහනම් ගිණුම් තත්ත්ව පෙන්වයි. ශ්‍රී ලාංකික ප්‍රජාව සඳහා Google ගිණුම මත පදනම් වූ සුදුසුකම් සමාලෝචනය භාවිත කරයි. ජාතික හැඳුනුම්පත් අංක හෝ ලේඛන එකතු නොකරයි.
- අවසර ලත් පරීක්ෂණ වීඩියෝ සහ PDF භාවිතයෙන් වීඩියෝ පාලක, පිටු මාරුව, පිටු අංකයකට යාම, zoom, fit width, fullscreen සහ PDF බාගැනීම සම්බන්ධ කර ඇත.
- පරිපාලන පිටුවෙන් පරිශීලක ගිණුම් සෙවීම, අනුමැතිය, තහනම් කිරීම සහ තහනම ඉවත් කිරීම, Google ගිණුම් සුදුසුකම්, සම්පත් සමාලෝචනය සහ විගණන සටහන් පාලනය කළ හැකිය. දක්වන වීඩියෝ සංඛ්‍යාව අවසර ලත් වීඩියෝ විවෘත කිරීම් ගණනයි.
- පැරණි password සහ registration පිටු, ව්‍යාජ සමාජ සහ නැරඹුම් සංඛ්‍යා, progress සහ bookmark අංග සහ අනුපිටපත් navigation ඉවත් කර ඇත. Next.js මුල් මූලාශ්‍ර යොමුවක් ලෙස සුරැකිණි. PWA සඳහා app shell සහ පොදු images cache වන අතර API දත්ත සහ පුද්ගලික මාධ්‍ය cache නොවේ.

### පරීක්ෂණ සහ ආරම්භ කිරීම

ඉහත PowerShell විධාන අනුව API සහ Vite සේවා ආරම්භ කරන්න. Backend පරීක්ෂණ 29/29 සහ Playwright browser පරීක්ෂණ 16/16 සාර්ථක විය. Typecheck, production build සහ Wrangler dry-run සාර්ථකයි. Chromium මඟින් 320, 375, 390, 768, 1024 සහ 1440 px පළල පරීක්ෂා කළෙමු. Browser screenshots සහ වේග මැනීම් ඉහත සබැඳිවල ඇත. පරීක්ෂණ සඳහා දේශීය synthetic ගිණුම් සහ මාධ්‍ය භාවිත කළෙමු.

### ඉතිරි බාධක

Hosted Supabase, සැබෑ Google OAuth සැකසුම්, ස්ථිර Cloudflare යෙදවීම සහ වීඩියෝ/PDF බෙදාහැරීම හා ගබඩා අවසරය තවම අවශ්‍යයි. සැබෑ සම්පත් ප්‍රකාශයට පත් කර නැත. Chromium පරීක්ෂණ දේශීයව සිදු කළ අතර Mobile Safari සහ Google හි සජීවී පිවිසුම පරීක්ෂා කිරීමට ඉතිරිව ඇත.
