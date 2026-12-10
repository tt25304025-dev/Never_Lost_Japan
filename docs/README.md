# NeverLost Japan

Frontend-only Next.js workspace for the existing NeverLost Japan UI. The app is in `apps/web` and the original design references are in `docs/design-reference`.

## Run locally

From the workspace root, with Node.js and npm installed, run the following commands.

```powershell
Set-Location apps/web
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The original login, registration, dashboard data, and JLPT content requests depend on legacy services excluded from this workspace. The production build currently fails while prerendering `/login`.

See [the LV-02A migration report](docs/UI_MIGRATION_REPORT.md) for verification and outstanding work.
