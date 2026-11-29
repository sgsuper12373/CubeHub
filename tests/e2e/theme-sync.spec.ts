import { expect, test } from "@playwright/test";

import { E2E_USERS, hasE2eUsers } from "./users";

/**
 * The theme follows the account (docs/batch-plan-2026-11-29.md → W4): pick
 * Paper on one "device", open the app on another with no theme cookie, and it
 * comes up Paper. Writes only test account A's own theme, and puts System back.
 */
test.skip(!hasE2eUsers(), "E2E_USER_A/B credentials not set");
// A dark OS, so "System" means Slate: Paper can only come from the account.
test.use({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" });

test("a theme picked on one device reaches another", async ({ browser }) => {
  const state = E2E_USERS[0].state;
  const one = await (await browser.newContext({ storageState: state, colorScheme: "dark" })).newPage();
  await one.goto("/home");
  const picker = one.getByRole("radiogroup", { name: "Theme" });
  await picker.getByRole("radio", { name: "Paper" }).click();
  await expect(one.locator("html")).toHaveAttribute("data-theme", "paper");
  // Let the save land (it's fire-and-forget after the cookie).
  await one.waitForLoadState("networkidle");

  // Another device: the same session, but no theme cookie of its own.
  const ctx = await browser.newContext({ storageState: state, colorScheme: "dark" });
  await ctx.clearCookies({ name: "cubehub-theme" });
  const two = await ctx.newPage();
  await two.goto("/home");
  // Signed in for real (not a guest page that happens to look right).
  await expect(two.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(two.locator("html")).toHaveAttribute("data-theme", "paper", { timeout: 10_000 });

  // Back to System on the account, so other specs see the default.
  await two.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "System" }).click();
  await two.waitForLoadState("networkidle");
});
