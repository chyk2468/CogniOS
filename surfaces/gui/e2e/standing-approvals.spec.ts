import { test, expect } from "./fixtures";

// The task-persistent "Allow every time" grant belongs to scheduled runs; a plain chat only
// ever offers the session-scoped "Always allow".
test("a plain session never offers Allow every time, even for an eligible call", async ({
  page,
}) => {
  await page.goto("/");
  const box = page.getByPlaceholder(/Ask CogniWork/);
  await expect(box).toBeVisible();

  await box.fill("post the digest");
  await page.getByRole("button", { name: "Send" }).click();

  // Same tool, same target — but without a run context the standing grant isn't offered;
  // the session-scoped Always-allow remains.
  await expect(page.getByRole("button", { name: "Allow once" }).last()).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow every time" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Always allow", exact: true }).last()).toBeVisible();
});
