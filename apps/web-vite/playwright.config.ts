
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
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
    { command: "npm exec -- tsx e2e/backend.ts", url: "http://127.0.0.1:18787/api/v1/health", timeout: 90000 },
    { command: "npm run preview:test", url: "http://127.0.0.1:4173", timeout: 90000,
      env: { NL_API_PROXY: "http://127.0.0.1:18787" } },
    { command: "npm run preview -- --host 127.0.0.1 --port 4174 --strictPort",
      url: "http://127.0.0.1:4174", timeout: 90000, env: { NL_API_PROXY: "http://127.0.0.1:18787" } },
  ],
});
