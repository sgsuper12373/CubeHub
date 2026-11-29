/**
 * Cookie-based theme preference. Zero dependencies, no FOUC.
 *
 * Strategy (docs/design-tokens.md):
 * - The `cubehub-theme` cookie is the single source of truth. It holds a
 *   theme id from src/themes ("slate", "paper") or "system"; the legacy
 *   "dark"/"light" values are still read.
 * - Server: layout.tsx renders `data-theme` and `.dark` from the cookie.
 * - "system" is resolved before first paint by the inline head script
 *   (src/themes/init-script.ts) and here on the client via matchMedia;
 *   `followSystemTheme` re-resolves it when the OS scheme changes.
 * - `.dark` is derived from the theme's `mode` so shadcn `dark:` variants
 *   keep working; token values are keyed on `data-theme`.
 */

import {
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  resolveThemeId,
  THEME_COOKIE,
  themeMode,
  type ThemePreference,
} from "@/themes/preference";

import { AUTH_COOKIE_PATTERN } from "@/lib/auth/viewer";
import { COOKIE_DOMAIN } from "@/lib/site-url";

export type { ThemePreference } from "@/themes/preference";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

/** Read the preference from a cookie header (works server- and client-side). */
export function getThemeFromCookie(cookieHeader?: string): ThemePreference {
  const raw = cookieHeader
    ?.split(";")
    .find((c) => c.trim().startsWith(`${THEME_COOKIE}=`))
    ?.split("=")[1]
    ?.trim();
  return parseThemePreference(raw);
}

/**
 * Subscription plumbing so components can read the current theme through
 * `useSyncExternalStore` instead of copying it into state inside an effect.
 * The cookie is the source of truth; this just announces when it changes.
 */
const listeners = new Set<() => void>();

export function subscribeTheme(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Client snapshot. Returns a string, so it is stable between reads. */
export function getThemeSnapshot(): ThemePreference {
  return getThemeFromCookie(
    typeof document === "undefined" ? undefined : document.cookie,
  );
}

/** Server snapshot — matches the default the root layout renders. */
export function getThemeServerSnapshot(): ThemePreference {
  return DEFAULT_THEME_PREFERENCE;
}

const SYSTEM_LIGHT = "(prefers-color-scheme: light)";

/** Resolve a preference against the OS scheme and apply it to <html>. */
function applyTheme(pref: ThemePreference): void {
  const id = resolveThemeId(pref, window.matchMedia(SYSTEM_LIGHT).matches ? "light" : "dark");
  const root = document.documentElement;
  root.dataset.theme = id;
  root.classList.toggle("dark", themeMode(id) === "dark");
}

/**
 * Set the preference — applies it to <html> and writes the cookie. Client-only.
 * Signed in, it's also saved to the account so other devices follow
 * (lib/theme-account.ts); `sync: false` when the account is where it came from.
 */
export function setTheme(pref: ThemePreference, { sync = true }: { sync?: boolean } = {}): void {
  if (typeof document === "undefined") return;
  if (sync && AUTH_COOKIE_PATTERN.test(document.cookie)) {
    void import("@/lib/actions/theme")
      .then(({ saveThemeToAccount }) => saveThemeToAccount(pref))
      .catch(() => {});
  }

  applyTheme(pref);

  // On `.cuberhub.me` when the hosts are split, so a theme picked on the
  // landing page carries into the app. The name stays `cubehub-theme`.
  const domain = COOKIE_DOMAIN ? `; domain=${COOKIE_DOMAIN}` : "";
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax${domain}`;

  for (const listener of listeners) listener();
}

/**
 * While the preference is "system", follow the OS light/dark switch live
 * instead of waiting for a reload. Returns the unsubscribe. Client-only.
 */
export function followSystemTheme(): () => void {
  const query = window.matchMedia(SYSTEM_LIGHT);
  const onChange = () => {
    if (getThemeSnapshot() === "system") applyTheme("system");
  };
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
