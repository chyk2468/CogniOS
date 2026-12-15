// The HubSpot detail page (M3.6 Step 4, UX-DECISIONS §21): multi-portal with
// Default/Sandbox/access tags, the private-app token modal, and the hidden-fields denylist.
import { expect } from "@playwright/test";
import { connectAccount, test } from "./fixtures";

async function openConnectors(page) {
  await page.goto("/");
  await page.getByTestId("account-row").click();
  await page.getByRole("button", { name: "Connectors", exact: true }).click();
}

test("connect modal takes the private-app token", async ({ page }) => {
  await openConnectors(page);
  await page.getByTestId("connector-hubspot").getByRole("button", { name: "Connect" }).click();
  await expect(page.getByTestId("add-connection-modal").getByPlaceholder("pat-…")).toBeVisible();
});

test("two portals: access and sandbox tags, make-default, disconnect repoints", async ({ page }) => {
  await connectAccount(page, "hubspot", { access: "write" });
  await connectAccount(page, "hubspot");
  await openConnectors(page);
  await page.getByTestId("connector-hubspot").click();

  await expect(page.getByTestId("hubspot-portal-111")).toContainText("Default");
  await expect(page.getByTestId("hubspot-access-tag-111")).toContainText("read & write");
  const sandbox = page.getByTestId("hubspot-portal-222");
  await expect(sandbox).toContainText("Sandbox");

  await page.getByTestId("hubspot-make-default-222").click();
  await expect(sandbox).toContainText("Default");
  await page.getByTestId("hubspot-disconnect-222").click();
  await expect(sandbox).toHaveCount(0);
  await expect(page.getByTestId("hubspot-portal-111")).toContainText("Default");
});

test("hidden fields round-trip and read back normalized", async ({ page }) => {
  await connectAccount(page, "hubspot");
  await openConnectors(page);
  await page.getByTestId("connector-hubspot").click();

  const row = page.getByTestId("hubspot-hidden-fields");
  await row.getByRole("textbox").fill("Salary");
  await row.getByRole("textbox").press("Enter");
  await expect(row).toContainText("salary"); // normalized lowercase from the PATCH echo
  await row.getByTitle("remove").click();
  await expect(row).not.toContainText("salary");
});
