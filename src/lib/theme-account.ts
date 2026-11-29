/**
 * The theme on the account (docs/batch-plan-2026-11-29.md → W4). The cookie
 * stays the fast path: the server renders from it, so there's never a flash.
 * The account copy (`user_settings.theme`) only corrects a device that hasn't
 * caught up yet. Pure, so the rule is unit-tested.
 */
import type { ThemePreference } from "@/themes/preference";

const STORED = new Set<string>(["slate", "paper", "system"]);

/**
 * The account's theme, or null when it was never chosen. The column's old
 * default, 'dark', was never picked by anyone, so it counts as unset.
 */
export function accountTheme(raw: unknown): ThemePreference | null {
  return typeof raw === "string" && STORED.has(raw) ? (raw as ThemePreference) : null;
}

/**
 * What a signed-in page load does:
 * - the account has a theme and this device's cookie differs → apply the
 *   account's (the account wins, so a choice made on the phone reaches the laptop);
 * - the account has none, and this device made a real choice → save it up;
 * - otherwise nothing.
 */
export function themeSyncStep(
  account: ThemePreference | null,
  cookie: ThemePreference,
): { kind: "apply"; theme: ThemePreference } | { kind: "upload"; theme: ThemePreference } | { kind: "none" } {
  if (account !== null) return account === cookie ? { kind: "none" } : { kind: "apply", theme: account };
  return cookie === "system" ? { kind: "none" } : { kind: "upload", theme: cookie };
}
