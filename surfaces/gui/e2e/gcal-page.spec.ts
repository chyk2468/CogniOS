// The Google Calendar detail page: gmail-parity multi-account (Default badge,
// Make default, per-account disconnect).
import { expect } from "@playwright/test";
import { connectAccount, test } from "./fixtures";

async function openConnectors(page) {
  await page.goto("/");
  await page.getByTestId("account-row").click();
  await page.getByRole("button", { name: "Connectors", exact: true }).click();
}

async function openWithAccounts(page, count) {
  for (let i = 0; i < count; i++) await connectAccount(page, "google_calendar");
  await openConnectors(page);
}

test("two accounts: the first stays default", async ({
  page,
}) => {
  await openWithAccounts(page, 2);
  await page.getByTestId("connector-google_calendar").click();
  await expect(page.getByTestId("gcal-detail")).toBeVisible();

  const rohit = page.getByTestId("gcal-account-rohit@gmail.com");
  const work = page.getByTestId("gcal-account-work@dlai.com");
  await expect(work).toBeVisible({ timeout: 10_000 });
  await expect(rohit).toContainText("Default");
  await expect(work).not.toContainText("Default");
  // list row summarizes the multi-account state
  await page.getByTestId("connectors-breadcrumb").click();
  await expect(page.getByTestId("connector-google_calendar")).toContainText("2 accounts");
});

test("Make default moves the badge; disconnecting the default repoints it", async ({
  page,
}) => {
  await openWithAccounts(page, 2);
  await page.getByTestId("connector-google_calendar").click();
  await expect(page.getByTestId("gcal-account-work@dlai.com")).toBeVisible({ timeout: 10_000 });

  await page.getByTestId("gcal-make-default-work@dlai.com").click();
  await expect(page.getByTestId("gcal-account-work@dlai.com")).toContainText("Default");
  await expect(page.getByTestId("gcal-account-rohit@gmail.com")).not.toContainText("Default");

  await page.getByTestId("gcal-disconnect-work@dlai.com").click();
  await expect(page.getByTestId("gcal-account-work@dlai.com")).toHaveCount(0);
  await expect(page.getByTestId("gcal-account-rohit@gmail.com")).toContainText("Default");
});
