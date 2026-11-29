import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import { accountTheme } from "@/lib/theme-account";
import type { TimerSettings } from "@/lib/timer/types";
import type { ThemePreference } from "@/themes/preference";

/**
 * The authenticated user, or null. Memoized per render pass so multiple
 * Server Components can call it without repeat network trips.
 *
 * Uses `getUser()` (not `getSession()`) because it revalidates the token
 * with Supabase rather than trusting the cookie.
 */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export type CurrentProfile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
};

/**
 * The current user's public profile row (username, display name, avatar),
 * or null when logged out. Created automatically on signup by the
 * `handle_new_user` trigger.
 */
export const getProfile = cache(async (): Promise<CurrentProfile | null> => {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, is_admin")
    .eq("id", user.id)
    .single();

  return data;
});

/**
 * Ensures the current user is an admin. If not, throws an error or redirects.
 */
export const requireAdmin = cache(async () => {
  const profile = await getProfile();
  if (!profile || !profile.is_admin) {
    throw new Error("Unauthorized: Admin access required.");
  }
  return profile;
});

/**
 * The subset of TimerSettings that is actually persisted server-side.
 * `holdMs`, `precision`, `inspectionAlert`, `previewDimension` and `inputMode` are client-only
 * (localStorage) — see `lib/timer/settings-persistence.ts`. Keeping this a
 * Pick<> rather than the full TimerSettings is what stops the server from
 * having to invent values it doesn't store.
 */
export type ServerTimerSettings = Pick<
  TimerSettings,
  "inspectionMode" | "hideTimeWhileSolving" | "showScramblePreview" | "trigger" | "timerFontSize" | "disableMouseClick"
>;

/**
 * Timer settings from user_settings, mapped to the client-side TimerSettings
 * shape. Returns null when logged out. Used by /timer's server shell to
 * pass initialSettings to <TimerScreen/> — avoids a client roundtrip.
 *
 * DB mapping (docs/database.md):
 * - inspection_type 'none' → off, 'wca_15s' → 15s, 'custom' → use custom_inspection_secs
 * - timer_trigger is passed through (DB: 'spacebar'|'stackmat'|'touch')
 */
export const getTimerSettings = cache(async (): Promise<ServerTimerSettings | null> => {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_settings")
    .select(
      "inspection_type, custom_inspection_secs, hide_time_while_solving, show_scramble_preview, timer_trigger, timer_font_size, disable_mouse_click",
    )
    .eq("user_id", user.id)
    .single();

  if (!data) return null;

  // Map DB inspection_type to InspectionMode
  let inspectionMode: "off" | "8s" | "15s" = "15s";
  if (data.inspection_type === "none") {
    inspectionMode = "off";
  } else if (data.inspection_type === "custom") {
    inspectionMode = data.custom_inspection_secs === 8 ? "8s" : "15s";
  }
  // wca_15s → "15s" (default)

  return {
    inspectionMode,
    hideTimeWhileSolving: data.hide_time_while_solving,
    showScramblePreview: data.show_scramble_preview,
    trigger: data.timer_trigger === "touch" ? "touch" as const : "spacebar" as const,
    timerFontSize: data.timer_font_size ?? 100,
    disableMouseClick: data.disable_mouse_click ?? false,
  };
});

/**
 * The theme saved on the signed-in cuber's account (lib/theme-account.ts), or
 * null: signed out, never chosen, or the read failed.
 */
export const getAccountTheme = cache(async (): Promise<ThemePreference | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("user_settings").select("theme").eq("user_id", user.id).maybeSingle();
  if (error) return null;
  return accountTheme((data as { theme?: unknown } | null)?.theme);
});
