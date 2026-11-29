"use client";

import { useEffect } from "react";

import { getThemeSnapshot, setTheme } from "@/lib/theme";
import { themeSyncStep } from "@/lib/theme-account";
import type { ThemePreference } from "@/themes/preference";

/**
 * Signed-in pages: line this device's theme up with the account's once per
 * page load (lib/theme-account.ts → themeSyncStep). The page was already drawn
 * from the cookie, so the only visible change is the first visit on a device
 * that hasn't caught up yet. Renders nothing.
 */
export function ThemeAccountSync({ account }: { account: ThemePreference | null }) {
  useEffect(() => {
    const step = themeSyncStep(account, getThemeSnapshot());
    if (step.kind === "apply") setTheme(step.theme, { sync: false });
    else if (step.kind === "upload") setTheme(step.theme);
  }, [account]);
  return null;
}
