
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const gallery = process.env.NL_SCREENSHOTS;
const course = "/japanese/nihongo-mori/jlpt-n1/v1-synthetic";
const checks = [
  ["/", "NeverLost Japan home"], ["/search?q=Shinkanzen%20Master", "Search resources"],
  ["/library/pdfs", "PDF library"], ["/login", "Sign in"],
  [course, "Practice"], [course + "/lesson/20", "Sign in to access this resource."],
] as const;

async function screenshot(page: Page, filename: string) {
  if (!gallery) return;
  await page.evaluate(async () => {
    const visibleImages = Array.from(document.images).filter((image) => {
      const box = image.getBoundingClientRect();
      return box.width > 0 && box.bottom > 0 && box.top < innerHeight;
    });
    await Promise.race([
      Promise.allSettled([document.fonts.ready, ...visibleImages.map((image) => image.decode())]),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  });
  await page.screenshot({ path: path.join(gallery, filename + ".png"), animations: "disabled" });
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - visualViewport!.width))
    .toBeLessThanOrEqual(2);
}

test("required public layouts fit all six viewport widths", async ({ page }) => {
  test.setTimeout(120000);
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, label] of checks) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const marker = route === "/" ? page.getByRole("link", { name: label }) :
        route === course ? page.getByRole("button", { name: /Practice/ }) :
        route.endsWith("/20") ? page.getByText(label, { exact: true }) : page.getByRole("heading", { name: label, exact: true });
      await expect(marker).toBeVisible();
      await noOverflow(page);
    }
  }
});

test("capture and validate the requested visual states", async ({ page, browser }) => {
  test.skip(!gallery, "Screenshots are opt-in via NL_SCREENSHOTS.");
  test.setTimeout(180000);
  await mkdir(gallery!, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Videos", exact: true })).toBeVisible();
  await page.waitForFunction(() => ["#category-japanese", "#topic-card-0"].every((selector) => {
    const element = document.querySelector(selector);
    return element && Number(getComputedStyle(element).opacity) > 0.95;
  }));
  await screenshot(page, "01-home-desktop");
  await page.setViewportSize({ width: 390, height: 920 });
  await screenshot(page, "02-home-mobile");
  await page.goto("/japanese/nihongo-mori/jlpt-n1");
  await expect(page.getByRole("link", { name: /Synthetic practice course/ })).toBeVisible();
  await screenshot(page, "03-jlpt-course-list");
  await page.goto(course);
  await expect(page.getByRole("link").filter({ hasText: "サンプル文法レッスン" }).first()).toBeVisible();
  await screenshot(page, "04-lesson-listing");
  await page.goto("/library/pdfs");
  await expect(page.getByRole("link", { name: "PDF details" }).first()).toBeVisible();
  await screenshot(page, "05-pdf-library");
  await page.goto("/search?q=Shinkanzen%20Master");
  await expect(page.getByRole("link", { name: "新完全マスター" })).toBeVisible();
  await screenshot(page, "06-search-results");
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await screenshot(page, "09-login");
  await page.getByRole("button", { name: "Local pending" }).click();
  await expect(page.getByRole("heading", { name: "Pending approval" })).toBeVisible();
  await screenshot(page, "10-account-status");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Local student" }).click();
  await expect(page.getByRole("heading", { name: "Approved account" })).toBeVisible();

  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(course + "/lesson/20");
    await expect(page.locator("video")).toBeVisible();
    await noOverflow(page);
    if (width === 390) await screenshot(page, "07-video-player");
    await page.goto("/resources/MOCK-PDF-001/read");
    await expect(page.getByText("Page 1 of 2", { exact: true })).toBeVisible();
    await expect(page.getByText("Loading PDF page…")).toBeHidden();
    await noOverflow(page);
    if (width === 390) await screenshot(page, "08-pdf-reader");
  }

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Local admin" }).click();
  await expect(page.getByRole("link", { name: "Admin panel" })).toBeVisible();
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin");
    await expect(page.getByText("Daily active users", { exact: true })).toBeVisible();
    await noOverflow(page);
    if (width === 1440) await screenshot(page, "11-admin-dashboard");
    await page.getByRole("link", { name: "Users", exact: true }).click();
    await expect(page.getByText("pending@neverlost.local", { exact: true })).toBeVisible();
    await noOverflow(page);
    if (width === 390) await screenshot(page, "12-user-management");
  }
  await page.getByRole("link", { name: "Resources", exact: true }).click();
  await page.getByRole("searchbox").fill("MOCK-PDF-001");
  await expect(page.getByText("Published · Eligible", { exact: true })).toBeVisible();
  await screenshot(page, "13-resource-management");

  const probe = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  await probe.addInitScript(() => {
    new PerformanceObserver((list) => {
      const latest = list.getEntries().at(-1);
      if (latest) document.documentElement.dataset.lcp = String(Math.round(latest.startTime));
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await probe.goto("http://127.0.0.1:4174/", { waitUntil: "load" });
  await expect(probe.getByRole("link", { name: "NeverLost Japan home" })).toBeVisible();
  await expect.poll(() => probe.evaluate(() => Number(document.documentElement.dataset.lcp ?? 0)), { timeout: 7000 }).toBeGreaterThan(0);
  const measurement = await probe.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    const paint = performance.getEntriesByName("first-contentful-paint")[0];
    const assets = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const scripts = assets.filter((entry) => /\.js$/.test(entry.name) && new URL(entry.name).origin === location.origin);
    return { domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd), loadMs: Math.round(nav.loadEventEnd),
      firstContentfulPaintMs: Math.round(paint?.startTime ?? 0), largestContentfulPaintMs: Number(document.documentElement.dataset.lcp ?? 0),
      heroBytes: assets.find((entry) => /hero-desktop\.webp$/.test(entry.name))?.encodedBodySize ?? 0,
      sameOriginScriptBytes: scripts.reduce((total, entry) => total + entry.encodedBodySize, 0), scripts: scripts.length };
  });
  await writeFile(path.join(gallery!, "performance.json"), JSON.stringify(measurement, null, 2) + "\n");
  await probe.close();
});
