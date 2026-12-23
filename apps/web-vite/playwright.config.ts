
import { defineConfig, devices } from "@playwright/test";

const webPort = Number(process.env.PLAYWRIGHT_WEB_PORT || 4173);
const prodPreviewPort = Number(process.env.PLAYWRIGHT_PROD_PORT || 4174);
const apiPort = Number(process.env.PLAYWRIGHT_API_PORT || 18787);

export default defineConfig({
  testDir: "./e2e",
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  projects: [
    { name: "chromium" },
    ...(process.env.NL_CROSS_BROWSER === "1" ? [
      { name: "firefox", use: devices["Desktop Firefox"] },
      { name: "webkit", use: devices["Desktop Safari"] },
    ] : []),
  ],
  webServer: [
    { command: `npm exec -- tsx e2e/backend.ts`, url: `http://127.0.0.1:${apiPort}/api/v1/health`, timeout: 90000,
      env: { PLAYWRIGHT_API_PORT: String(apiPort) } },
    { command: `npm run preview:test -- --port ${webPort} --strictPort`, url: `http://127.0.0.1:${webPort}`, timeout: 90000,
      env: { NL_API_PROXY: `http://127.0.0.1:${apiPort}` } },
    { command: `npm run preview -- --host 127.0.0.1 --port ${prodPreviewPort} --strictPort`,
      url: `http://127.0.0.1:${prodPreviewPort}`, timeout: 90000, env: { NL_API_PROXY: `http://127.0.0.1:${apiPort}` } },
  ],
});
