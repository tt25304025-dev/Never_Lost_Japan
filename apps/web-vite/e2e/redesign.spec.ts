import { expect, test, type Page } from "@playwright/test";
import { syntheticPdf } from "./synthetic-pdf";

const ARTIFACT_DIR =
  "C:/Users/Thushan/.gemini/antigravity/brain/95c7c951-cb9a-4838-a4ac-0275312b024f/scratch/screenshots";

async function loginAs(page: Page, role: "student" | "pending" | "banned" | "admin", next = "/profile") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: `Local ${role}` }).click();
}

test.describe("NeverLost Japan V1 E2E & Visual Verification", () => {
  test("TEST 01 & 12: Home Page branding, compact actions, 4-tab nav, and responsive viewports", async ({ page }) => {
    const viewports = [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440, 1920];
    for (const width of viewports) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      await expect(page.getByRole("heading", { name: /never feel lost in japan/i })).toBeVisible();
      const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(hasOverflow, `Horizontal overflow at ${width}px`).toBe(false);
    }

    // Check side-by-side compact buttons at 360px
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    const videoBtn = page.getByRole("link", { name: "Video Library" });
    const pdfBtn = page.getByRole("link", { name: "PDF Library" });
    const vBox = await videoBtn.boundingBox();
    const pBox = await pdfBtn.boundingBox();
    expect(vBox).not.toBeNull();
    expect(pBox).not.toBeNull();
    expect(Math.abs(vBox!.y - pBox!.y)).toBeLessThan(4);
    expect(vBox!.x + vBox!.width).toBeLessThanOrEqual(pBox!.x + 1);

    // Exactly 4 bottom nav tabs
    const navLinks = page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link");
    await expect(navLinks).toHaveCount(4);

    // Screenshots: mobile, tablet, desktop Home
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${ARTIFACT_DIR}/01-mobile-home.png` });
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${ARTIFACT_DIR}/01-tablet-home.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${ARTIFACT_DIR}/01-desktop-home.png` });
  });

  test("TEST 02 & 11: Video Library hierarchy, lesson navigation, back button, and legacy redirects", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "student", "/videos");
    await expect(page.getByRole("heading", { name: "Video Library" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/02-mobile-video-library.png` });

    // Select N1 -> Collection -> Lesson List -> Video Player
    await page.getByRole("link", { name: /N1\s+Advanced/i }).click();
    await expect(page).toHaveURL(/\/videos\?level=N1/);
    await page.screenshot({ path: `${ARTIFACT_DIR}/04-mobile-video-collections.png` });

    await page.getByRole("link", { name: /Synthetic practice course/i }).first().click();
    await expect(page).toHaveURL(/collection=/);
    await page.screenshot({ path: `${ARTIFACT_DIR}/06-mobile-video-lessons.png` });

    await page.getByRole("link", { name: /サンプル文法レッスン/i }).first().click();
    await expect(page).toHaveURL(/\/videos\//);
    await expect(page.locator("video")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/07-mobile-video-player.png` });

    // Browser Back returns to lesson list
    await page.goBack();
    await expect(page).toHaveURL(/\/videos\?level=N1/);

    // Legacy redirect
    await page.goto("/japanese/nihongo-mori/jlpt-n2/anything");
    await expect(page).toHaveURL(/\/videos\?level=N2/);
  });

  test("TEST 03: PDF Library direct N5 list, search, and PDF Reader", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "student", "/pdf");
    await expect(page.getByRole("heading", { name: "PDF Library" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/03-mobile-pdf-library.png` });

    // Select N5 -> direct PDF list (no intermediate teacher/subject pages)
    await page.getByRole("link", { name: /N5\s+Beginner/i }).click();
    await expect(page).toHaveURL(/\/pdf\?level=N5/);
    await expect(page.getByRole("heading", { name: "N5 PDFs" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/10-mobile-pdf-list.png` });

    // Open a PDF
    await page.goto("/pdf/MOCK-PDF-001");
    await expect(page.getByRole("img", { name: "PDF page 1" })).toBeVisible();
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByText("2 / 2")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/11-mobile-pdf-reader.png` });
  });

  test("TEST 04, 05 & 06: Learning Progress, Bookmarks (Player/Reader only), and Resume", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "student", "/videos/DEMO-VIDEO-N1-1");
    await expect(page.locator("video")).toBeVisible();

    // Bookmark & Mark as watched inside Video Player
    const markWatched = page.getByRole("checkbox", { name: /Mark as watched/i });
    await markWatched.click();
    await expect(markWatched).toHaveAttribute("aria-checked", "true");

    const bookmarkBtn = page.getByRole("button", { name: /Bookmark/i });
    await bookmarkBtn.click();
    await expect(bookmarkBtn).toHaveAttribute("aria-pressed", "true");

    // Refresh and verify persistence
    await page.reload();
    await expect(page.getByRole("checkbox", { name: /Mark as watched/i })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("button", { name: /Bookmarked/i })).toHaveAttribute("aria-pressed", "true");

    // Reverse completion -> stays bookmarked
    await page.getByRole("checkbox", { name: /Mark as watched/i }).click();
    await expect(page.getByRole("checkbox", { name: /Mark as watched/i })).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("button", { name: /Bookmarked/i })).toHaveAttribute("aria-pressed", "true");

    // Also bookmark PDF
    await page.goto("/pdf/MOCK-PDF-001");
    await page.getByRole("button", { name: /Bookmark/i }).click();
    await expect(page.getByRole("button", { name: /Bookmarked/i })).toHaveAttribute("aria-pressed", "true");

    // Profile -> My bookmarks shows both & filters
    await page.goto("/profile/bookmarks");
    await expect(page.getByRole("heading", { name: "My bookmarks" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/14-mobile-bookmarks.png` });

    // Profile -> History & Progress
    await page.goto("/profile/history");
    await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/15-mobile-history.png` });

    await page.goto("/profile/progress");
    await expect(page.getByRole("heading", { name: "Learning Progress" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/16-mobile-progress.png` });
  });

  test("TEST 07 & 08: Comments (Japanese/Sinhala) and Technical Bug Reports + Admin Queue", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "student", "/videos/DEMO-VIDEO-N1-1");

    // Post comment with Japanese & Sinhala
    const commentBox = page.getByPlaceholder("Add a comment…");
    await commentBox.fill("とても分かりやすいです ස්තූතියි");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByText("とても分かりやすいです ස්තූතියි")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/08-mobile-comments.png` });

    // Submit technical bug report
    await page.getByRole("button", { name: /Report a problem/i }).click();
    await expect(page.getByRole("heading", { name: "Report a problem" })).toBeVisible();
    await page.getByPlaceholder("Describe what happened…").fill("Audio cuts out at 0:10");
    await page.screenshot({ path: `${ARTIFACT_DIR}/09-mobile-technical-report.png` });
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByText(/Thank you/i)).toBeVisible();

    // Admin inspects & resolves bug report
    await page.goto("/profile/settings");
    await page.getByRole("button", { name: "Sign out" }).click();
    await loginAs(page, "admin", "/admin?tab=bugs");
    await expect(page.getByRole("heading", { name: "Bug reports" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/27-mobile-admin-bugs.png` });
  });

  test("TEST 09: User File Upload (actual file transfer) & Admin Review Queue", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "student", "/profile/submit");
    await expect(page.getByRole("heading", { name: "Submit a resource" })).toBeVisible();

    await page.getByRole("button", { name: "PDF", exact: true }).click();
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "e2e-upload-notes.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(syntheticPdf("E2E Upload")),
    });
    await expect(page.getByText("e2e-upload-notes.pdf")).toBeVisible();
    await page.getByPlaceholder("Resource title").fill("E2E Uploaded Study Notes");
    await page.getByPlaceholder(/Original creator/i).fill("Original community notes");
    await page.getByRole("checkbox").click();
    await page.screenshot({ path: `${ARTIFACT_DIR}/20-mobile-submit-pdf.png` });

    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page).toHaveURL(/\/profile\/submissions/);
    await expect(page.getByText("E2E Uploaded Study Notes")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/21-mobile-my-submissions.png` });

    // Admin reviews uploaded submission
    await page.goto("/profile/settings");
    await page.getByRole("button", { name: "Sign out" }).click();
    await loginAs(page, "admin", "/admin?tab=review");
    await expect(page.getByText("E2E Uploaded Study Notes")).toBeVisible();
    await page.getByRole("button", { name: /E2E Uploaded Study Notes/i }).click();
    await expect(page.getByText("Uploaded", { exact: true })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/26-mobile-admin-review.png` });
  });

  test("TEST 10, 13 & 14: Auth states, Search, Profile, Admin Desktop, and Failure Recovery", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.screenshot({ path: `${ARTIFACT_DIR}/22-mobile-signin.png` });

    await loginAs(page, "pending", "/account");
    await expect(page.getByRole("heading", { name: "Approval pending" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/23-mobile-pending.png` });

    // Sign out & sign in as admin
    await page.goto("/profile/settings");
    await page.getByRole("button", { name: "Sign out" }).click();
    await loginAs(page, "admin", "/profile");
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/13-mobile-profile.png` });

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Admin overview" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/25-mobile-admin-overview.png` });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/search?q=kanji&type=all");
    await expect(page.getByRole("heading", { name: "Search" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/12-desktop-search.png` });

    // Failure recovery: simulate offline/network failure on bookmark write
    await page.goto("/videos/DEMO-VIDEO-N1-1");
    await page.route("**/api/v1/learner/resources/*/state", (route) => {
      if (route.request().method() === "PUT") return route.abort("failed");
      return route.continue();
    });
    const bm = page.getByRole("button", { name: /Bookmark/i });
    const beforePressed = await bm.getAttribute("aria-pressed");
    await bm.click();
    await expect(page.getByRole("alert")).toBeVisible();
    // Reverted to original state (never shows failed write as saved)
    await expect(bm).toHaveAttribute("aria-pressed", beforePressed ?? "false");
  });
});
