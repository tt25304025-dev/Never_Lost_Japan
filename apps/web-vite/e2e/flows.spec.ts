
import { expect, test, type Page } from "@playwright/test";
import { syntheticPdf } from "./synthetic-pdf";

const course = "/japanese/nihongo-mori/jlpt-n1/v1-synthetic";
const video = course + "/lesson/20";
const pdf = "/resources/MOCK-PDF-001/read";

async function login(page: Page, role: "student" | "pending" | "banned" | "admin", next = "/account") {
  await page.goto("/login?next=" + encodeURIComponent(next));
  await page.getByRole("button", { name: "Local " + role }).click();
}

test("guest browses N1, N2 and N3; lessons follow teaching order", async ({ page }) => {
  await page.goto("/japanese/nihongo-mori");
  for (const level of ["N1", "N2", "N3"]) {
    await page.getByRole("link", { name: new RegExp("JLPT " + level) }).first().click();
    await expect(page.getByRole("link", { name: /Synthetic practice course/ })).toBeVisible();
    await page.goBack();
  }
  await page.goto(course);
  const lessons = page.getByRole("link").filter({ hasText: "サンプル文法レッスン" });
  await expect(lessons).toHaveCount(2);
  await expect(lessons.first()).toHaveAttribute("href", /lesson\/20$/);
  await expect(lessons.last()).toHaveAttribute("href", /lesson\/10$/);
});

test("Japanese titles, English aliases, course filters and PDF pagination", async ({ page }) => {
  await page.goto("/search");
  const input = page.getByRole("searchbox", { name: "Search resources" });
  await input.fill("新完全マスター");
  await expect(page.getByRole("link", { name: "新完全マスター" })).toBeVisible();
  await input.fill("Shinkanzen Master");
  await expect(page.getByRole("link", { name: "新完全マスター" })).toBeVisible();
  await input.fill("");
  await page.getByRole("combobox", { name: "Type", exact: true }).selectOption("video");
  await page.getByRole("combobox", { name: "JLPT level" }).selectOption("N1");
  await page.getByRole("combobox", { name: "Course", exact: true }).selectOption("v1-synthetic");
  await expect(page.getByText("2 results")).toBeVisible();

  await page.goto("/library/pdfs");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("Practice");
  await page.getByRole("combobox", { name: "Subcategory", exact: true }).selectOption("Vocabulary");
  await expect(page.getByText("12 results")).toBeVisible();
  await page.getByRole("searchbox").fill("no-such-resource");
  await expect(page.getByText(/No matching resources/)).toBeVisible();
});

test("guest cannot get an authorized video capability", async ({ page, request }) => {
  await page.goto(video);
  await expect(page.getByText("Sign in to access this resource.")).toBeVisible();
  expect((await request.get("/api/v1/resources/DEMO-VIDEO-N1-1/access?op=watch")).status()).toBe(401);
  await expect(page.locator("video")).toHaveCount(0);
});

test("pending user sees the approval state and cannot read", async ({ page }) => {
  await login(page, "pending");
  await expect(page.getByRole("heading", { name: "Pending approval" })).toBeVisible();
  await page.goto(pdf);
  await expect(page.getByText("Your account is pending approval.")).toBeVisible();
});

test("banned user sees the ban state and cannot watch", async ({ page }) => {
  await login(page, "banned");
  await expect(page.getByRole("heading", { name: "Account banned" })).toBeVisible();
  await page.goto(video);
  await expect(page.getByText("Your account is banned.")).toBeVisible();
});

test("authorized video plays; previous and next follow teaching order", async ({ page }) => {
  await login(page, "student", video);
  const player = page.locator("video");
  await expect(player).toBeVisible();
  await player.evaluate((element: HTMLVideoElement) => {
    element.muted = true;
    return element.play();
  });
  await expect.poll(() => player.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0);
  await player.evaluate((element: HTMLVideoElement) => {
    element.pause();
    element.currentTime = 1.5;
  });
  await expect.poll(() => player.evaluate((element: HTMLVideoElement) =>
    !element.seeking && Math.abs(element.currentTime - 1.5) < 0.1)).toBe(true);
  await page.getByRole("link", { name: "Next lesson" }).click();
  await expect(page).toHaveURL(/lesson\/10$/);
  await expect(page.getByRole("link", { name: "Previous lesson" })).toHaveAttribute("href", /lesson\/20$/);
});

test("approved learner can download only the explicitly permitted lesson", async ({ page }) => {
  await login(page, "student", video);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download video" }).click();
  expect((await download).suggestedFilename()).toBe("DEMO-VIDEO-N1-1.webm");
  await page.getByRole("link", { name: "Next lesson" }).click();
  await expect(page.getByRole("button", { name: "Download video" })).toBeDisabled();
  await expect(page.getByText("Download is unavailable for this resource.")).toBeVisible();
});

test("authorized PDF renders, changes page, zooms and downloads", async ({ page }) => {
  await login(page, "student", pdf);
  await expect(page.getByText("Page 1 of 2", { exact: true })).toBeVisible();
  await expect(page.getByText("Loading PDF page…")).toBeHidden();
  await expect(page.getByRole("img", { name: "PDF page 1" })).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 2", { exact: true })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Jump to page" }).fill("1");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByText("Page 1 of 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Fit width" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("MOCK-PDF-001.pdf");
});

test("single-page Japanese PDF signals slow loading, renders its glyph and enters fullscreen", async ({ page }) => {
  await login(page, "student");
  await expect(page.getByRole("heading", { name: "Approved account" })).toBeVisible();
  let release!: () => void;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/v1/media/synthetic/MOCK-PDF-001?op=read", async (route) => {
    await wait;
    await route.fulfill({ contentType: "application/pdf", body: syntheticPdf(1) });
  });
  try {
    await page.goto(pdf);
    await expect(page.getByText("Loading authorized media…")).toBeVisible();
  } finally { release(); }
  await expect(page.getByText("Page 1 of 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Loading PDF page…")).toBeHidden();
  await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
  const canvas = page.getByRole("img", { name: "PDF page 1" });
  const glyphPixel = await canvas.evaluate((element: HTMLCanvasElement) =>
    element.getContext("2d")?.getImageData(Math.floor(element.width * 0.4), Math.floor(element.height * 0.52), 1, 1).data[0]);
  expect(glyphPixel).toBeLessThan(30);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.getByRole("button", { name: "Fullscreen" }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute("aria-label"))).toBe("PDF reader");
  }
});

test("larger synthetic PDF jumps to the last page using one bounded canvas", async ({ page }) => {
  const content = syntheticPdf(96, 32768);
  expect(content.length).toBeGreaterThan(3_000_000);
  await page.route("**/api/v1/media/synthetic/MOCK-PDF-001?op=read", (route) =>
    route.fulfill({ contentType: "application/pdf", body: content }));
  await login(page, "student", pdf);
  await expect(page.getByText("Page 1 of 96", { exact: true })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Jump to page" }).fill("96");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByText("Page 96 of 96", { exact: true })).toBeVisible();
  await expect(page.getByText("Loading PDF page…")).toBeHidden();
  await expect(page.locator("canvas")).toHaveCount(1);
  const area = await page.getByRole("img", { name: "PDF page 96" })
    .evaluate((canvas: HTMLCanvasElement) => canvas.width * canvas.height);
  expect(area).toBeLessThan(4_510_000);
});

test("ordinary users cannot open admin; logout clears protected state", async ({ page }) => {
  await login(page, "student");
  await expect(page.getByRole("heading", { name: "Approved account" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "403 · Access denied" })).toBeVisible();
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto(pdf);
  await expect(page.getByText("Sign in to access this resource.")).toBeVisible();
});

test("admin searches, approves, bans and unbans a user and sees the audit", async ({ page }) => {
  await login(page, "admin", "/admin");
  await expect(page.getByText("Pending accounts", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search users" }).fill("pending@neverlost.local");
  for (const [action, status] of [["Approve", "approved"], ["Ban", "banned"], ["Unban", "approved"]]) {
    await page.getByRole("button", { name: action, exact: true }).click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByText("Account status updated.")).toBeVisible();
    await expect(page.getByText(status, { exact: true })).toBeVisible();
  }
  await page.getByRole("link", { name: "Audit history", exact: true }).click();
  await expect(page.getByText("user.status.banned", { exact: true }).first()).toBeVisible();
});

test("admin manages eligibility and synthetic publication", async ({ page }) => {
  await login(page, "admin", "/admin?tab=eligibility");
  await page.getByLabel("Google account email").fill("coverage@example.test");
  await page.getByRole("button", { name: "Add eligible account" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "coverage@example.test" });
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Google eligibility removed.")).toBeVisible();
  await page.getByRole("link", { name: "Resources", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search resources" }).fill("DEMO-PDF-024");
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Unpublished · Eligible")).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Published · Eligible", { exact: true })).toBeVisible();
});

test("mobile menu and missing route", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByLabel("Open menu").click();
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: "PDF library" }).click();
  await expect(page.getByRole("heading", { name: "PDF library" })).toBeVisible();
  await page.goto("/missing-route");
  await expect(page.getByRole("heading", { name: "404 · Page not found" })).toBeVisible();
});

test("production has an installable manifest and offline shell without cached API responses", async ({ page, context }) => {
  const prodBase = `http://127.0.0.1:${process.env.PLAYWRIGHT_PROD_PORT || 4174}`;
  await page.goto(`${prodBase}/login`);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Local (student|admin)/ })).toHaveCount(0);
  const manifest = await page.locator("link[rel=manifest]").getAttribute("href");
  expect(manifest).toBeTruthy();
  const result = await page.request.get(new URL(manifest!, page.url()).href);
  expect((await result.json()).icons).toHaveLength(3);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const authorized = await page.evaluate(async () => {
    const headers = { "X-Test-User": JSON.stringify({
      sub: "00000000-0000-4000-8000-000000000002", email: "student@neverlost.local",
    }) };
    const grant = await fetch("/api/v1/resources/MOCK-PDF-001/access?op=read", { headers });
    const { capability } = await grant.json();
    const media = await fetch(capability.url, { headers });
    return { type: media.headers.get("Content-Type"), bytes: (await media.arrayBuffer()).byteLength };
  });
  expect(authorized.type).toBe("application/pdf");
  expect(authorized.bytes).toBeGreaterThan(0);
  await context.setOffline(true);
  await page.goto(`${prodBase}/`);
  await expect(page.getByRole("link", { name: "NeverLost Japan home" })).toBeVisible();
  expect(await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      if ((await cache.keys()).some((item) => new URL(item.url).pathname.startsWith("/api/"))) return false;
    }
    return true;
  })).toBe(true);
});

test.describe("controlled failure paths", () => {
  test.use({ serviceWorkers: "block" });

  test("damaged PDF presents a reader error while preserving navigation", async ({ page }) => {
    await page.route("**/api/v1/media/synthetic/MOCK-PDF-001*", (route) =>
      route.fulfill({ contentType: "application/pdf", body: "Invalid PDF test payload" }));
    await login(page, "student", pdf);
    await expect(page.getByRole("alert")).toHaveText(/could not be opened/);
    await expect(page.getByRole("link", { name: /Resource details/ })).toBeVisible();
  });

  test("expired PDF authorization returns the learner to sign-in without opening a reader", async ({ page }) => {
    await page.route("**/api/v1/media/synthetic/MOCK-PDF-001?op=read", (route) =>
      route.fulfill({ status: 401, json: { error: { code: "UNAUTHORIZED" } } }));
    await login(page, "student", pdf);
    await expect(page.getByText("Sign in to access this resource.")).toBeVisible();
    await expect(page.getByRole("region", { name: "PDF reader" })).toHaveCount(0);
  });

  test("search prevents stale responses and reports rate limits", async ({ page }) => {
    let launched!: () => void;
    const started = new Promise<void>((resolve) => { launched = resolve; });
    await page.route("**/api/v1/search?*", async (route) => {
      const query = new URL(route.request().url()).searchParams.get("q");
      if (query === "older") {
        launched();
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await route.fulfill({ json: { items: [], total: 0, page: 1, totalPages: 1 } }).catch(() => {});
      } else if (query === "limited") {
        await route.fulfill({ status: 429, json: { error: { code: "RATE_LIMITED" } } });
      } else await route.continue();
    });
    await page.goto("/search");
    const input = page.getByRole("searchbox", { name: "Search resources" });
    await input.fill("older");
    await started;
    await input.fill("Shinkanzen Master");
    await expect(page.getByRole("link", { name: "新完全マスター" })).toBeVisible();
    await expect(page.getByText(/No matching resources/)).toHaveCount(0);
    await input.fill("limited");
    await expect(page.getByRole("alert")).toContainText("Too many requests.");
  });
});

test("admin views and previews unpublished resources in catalogue and loses access after sign out", async ({ page }) => {
  await login(page, "admin", "/admin?tab=resources");
  await page.getByRole("searchbox", { name: "Search resources" }).fill("DEMO-PDF-024");
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Unpublished · Eligible")).toBeVisible();

  await page.goto("/search?q=DEMO-PDF-024");
  await expect(page.getByText("DEMO-PDF-024")).toBeVisible();

  await page.goto("/resources/DEMO-PDF-024");
  await expect(page.getByText("Admin preview (unpublished)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Read online" })).toBeVisible();

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.goto("/search?q=DEMO-PDF-024");
  await expect(page.getByText(/No matching resources/)).toBeVisible();
});
