import { expect, test } from "@playwright/test";

/**
 * The beta Feedback form (docs/batch-plan-2026-11-29.md → W1 step 4). These
 * tests fill the hidden honeypot field, so the server action answers "sent"
 * without calling the database: nothing is written to the live project. The
 * database side is supabase/tests/feedback_test.sql.
 */

test("phone: More → Send feedback, with the page it came from", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn");
  await page.getByRole("button", { name: /^More/ }).click();
  await page.getByRole("button", { name: "Send feedback" }).click();

  const dialog = page.getByRole("dialog", { name: "Send feedback" });
  await expect(dialog).toBeVisible();
  const send = dialog.getByRole("button", { name: "Send" });
  await expect(send).toBeDisabled();
  await dialog.getByLabel("Your note").fill("e2e: the Learn page is lovely");
  await dialog.locator('input[name="website"]').fill("bot", { force: true });
  await send.click();
  await expect(dialog.getByRole("status")).toContainText("Thanks!");
  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(dialog).toHaveCount(0);
});

test("desktop: the sidebar's Feedback opens the form, Escape closes it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/timer");
  await page.getByRole("button", { name: "Feedback" }).click();
  const dialog = page.getByRole("dialog", { name: "Send feedback" });
  await expect(dialog.getByLabel("Your note")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("Ctrl+K → Send feedback opens the form over the same page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/stats");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("feedback");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Send feedback" })).toBeVisible();
  await expect(page).toHaveURL(/\/stats$/);
});
