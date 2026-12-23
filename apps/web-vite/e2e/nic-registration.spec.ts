import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, role: "student" | "pending" | "banned" | "admin", next = "/register") {
  await page.goto("/login?next=" + encodeURIComponent(next));
  await page.getByRole("button", { name: "Local " + role }).click();
}

async function loginCustom(page: Page, sub: string, email: string, fullName: string, next = "/register") {
  await page.goto("/login");
  await page.evaluate(
    (payload) => sessionStorage.setItem("nl_local_test", JSON.stringify(payload)),
    { sub, email, fullName },
  );
  await page.goto(next);
}

test("new user registers with valid Sri Lankan NIC and gets immediate auto-approval", async ({ page }) => {
  await loginCustom(
    page,
    "00000000-0000-4000-8000-000000000088",
    "e2e-auto@neverlost.local",
    "E2E Auto Student",
  );
  await expect(page.getByRole("heading", { name: "Complete Your Registration" })).toBeVisible();
  await expect(page.getByText("e2e-auto@neverlost.local")).toBeVisible();

  await page.getByLabel("Sri Lankan NIC number").fill("951234567v");
  await expect(page.getByText("NIC format looks valid.")).toBeVisible();
  await page.getByRole("checkbox", { name: /I accept the Never Lost Japan Terms/i }).check();
  await page.getByRole("button", { name: "Complete Registration" }).click();

  await expect(page.getByRole("heading", { name: "Registration approved automatically" })).toBeVisible();
  await page.getByRole("link", { name: "Go to courses" }).click();
  await expect(page).toHaveURL(/\/japanese\/nihongo-mori/);
});

test("returning approved user does not need to enter NIC again", async ({ page }) => {
  await login(page, "student", "/register");
  await expect(page.getByRole("heading", { name: "Account already approved" })).toBeVisible();
  await expect(page.getByLabel("Sri Lankan NIC number")).toHaveCount(0);
});

test("banned user cannot complete registration", async ({ page }) => {
  await login(page, "banned", "/register");
  await expect(page.getByRole("heading", { name: "Account banned" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Complete Registration" })).toHaveCount(0);
});

test("invalid NIC enters manual admin review and admin can review it", async ({ page, request }) => {
  const freshUser = {
    sub: "00000000-0000-4000-8000-000000000099",
    email: "e2e-manual@neverlost.local",
    fullName: "E2E Manual Student",
  };
  await loginCustom(page, freshUser.sub, freshUser.email, freshUser.fullName);
  await expect(page.getByText("e2e-manual@neverlost.local")).toBeVisible();

  await page.getByLabel("Sri Lankan NIC number").fill("199906000123");
  await page.getByRole("checkbox", { name: /I accept the Never Lost Japan Terms/i }).check();
  await page.getByRole("button", { name: "Complete Registration" }).click();

  await expect(
    page.getByText("We couldn't automatically validate your registration details. Your account is pending admin review. Please wait for approval."),
  ).toBeVisible();

  const mediaRes = await request.get("/api/v1/resources/MOCK-VID-001/access?op=watch", {
    headers: { "X-Test-User": JSON.stringify(freshUser) },
  });
  expect(mediaRes.status()).toBe(403);

  await page.evaluate(() => sessionStorage.removeItem("nl_local_test"));
  await login(page, "admin", "/admin?tab=registrations");
  await expect(page.getByText("e2e-manual@neverlost.local")).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).first().click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Registration approved.")).toBeVisible();
});

test("mobile registration layout has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "student", "/register");
  await expect(page.getByRole("heading", { name: "Complete Your Registration" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
