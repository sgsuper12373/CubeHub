import { expect, test } from "@playwright/test";

import { E2E_USERS, hasE2eUsers } from "./users";

/**
 * The admin report queue (docs/batch-plan-2026-11-29.md → W1 step 5). Only
 * the gate is checked here: the e2e accounts aren't admins, and acting on
 * real reports would change live data. The database side is
 * supabase/tests/admin_reports_test.sql; the card is unit-tested.
 */

test("a guest is sent away from the report queue", async ({ page }) => {
  await page.goto("/master-access/reports");
  await expect(page).not.toHaveURL(/master-access/);
});

test.describe("signed in, not an admin", () => {
  test.skip(!hasE2eUsers(), "E2E_USER_A/B credentials not set");
  test.use({ storageState: E2E_USERS[0].state });

  test("is sent away too, from reports and feedback", async ({ page }) => {
    for (const path of ["/master-access/reports", "/master-access/feedback"]) {
      await page.goto(path);
      await expect(page).not.toHaveURL(/master-access/);
    }
  });
});
