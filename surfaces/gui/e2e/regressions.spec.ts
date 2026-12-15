// User-visible bugs that shipped once: each test fails on the behaviour it names.
import { test, expect } from "./fixtures";

test("archived chats stay reachable in the chronological sidebar", async ({ page }) => {
  await page.route("**/v1/settings", (r) => r.fulfill({ json: { nav_layout: "flat" } }));
  await page.goto("/");
  const row = page.getByTitle("Weekly plan 2");
  await row.hover();
  await row.getByTestId("row-menu").click();
  await row.getByTestId("row-menu-archive").click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: /Archived \(1\)/ }).click();
  await expect(row).toBeVisible();
});

test("a slow chat's messages never land in the chat opened after it", async ({ page }) => {
  let releaseSlow!: () => void;
  const slow = new Promise<void>((resolve) => (releaseSlow = resolve));
  await page.route("**/v1/sessions/*/messages", async (route) => {
    const first = route.request().url().includes("/wp-1/");
    if (first) await slow;
    await route.fulfill({
      json: { messages: [{ role: "user", content: first ? "from plan one" : "from plan two" }] },
    });
  });
  await page.goto("/");
  await page.getByTitle("Weekly plan 1").click();
  await page.getByTitle("Weekly plan 2").click();
  await expect(page.getByText("from plan two")).toBeVisible();
  const late = page.waitForResponse((r) => r.url().includes("/wp-1/messages"));
  releaseSlow();
  await late;
  await page.waitForTimeout(200); // give a wrong render the chance to happen
  await expect(page.getByText("from plan two")).toBeVisible();
  await expect(page.getByText("from plan one")).toHaveCount(0);
});

test("Escape closes a dialog before the window it belongs to", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("account-row").click();
  await page.getByRole("button", { name: "Connectors", exact: true }).click();
  await page.getByTestId("connector-notion").getByRole("button", { name: "Connect" }).click();
  await expect(page.getByTestId("add-connection-modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("add-connection-modal")).toHaveCount(0);
  await expect(page.getByTestId("connector-notion")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("connector-notion")).toHaveCount(0);
});

test("Run setup again opens the wizard on top, not behind Settings", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("account-row").click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator(".floating-window")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("cogniwork:open-onboarding")));
  await page.getByTestId("ob-continue").click();
  await expect(page.getByTestId("ob-step-tools")).toBeVisible();
});

test("the vision model setting is saved", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("account-row").click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Models", exact: true }).click();
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/v1/settings/vision-model")),
    page.getByTestId("vision-model").selectOption("gpt-4o-mini"),
  ]);
  expect(req.postDataJSON()).toEqual({ vision_model: "gpt-4o-mini" });
});

test("a narrow window folds the side panels so the chat stays usable, and widening restores them", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const app = page.locator(".app");
  await expect(page.locator(".sidebar")).toBeVisible();
  await page.setViewportSize({ width: 400, height: 800 });
  await expect(app).toHaveClass(/nav-collapsed/);
  await expect
    .poll(async () => (await page.locator(".composer").boundingBox())?.width ?? 0)
    .toBeGreaterThan(300);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(app).not.toHaveClass(/nav-collapsed/);
});
