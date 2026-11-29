"use server";

import { getUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { accountTheme } from "@/lib/theme-account";

/**
 * Saves the theme to the signed-in cuber's account, so their other devices
 * follow. Guests: nothing to do. Never throws: the cookie already holds the
 * choice on this device, so a failed save only delays the other devices.
 */
export async function saveThemeToAccount(theme: string): Promise<{ ok: boolean }> {
  const value = accountTheme(theme);
  if (!value) return { ok: false };
  const user = await getUser();
  if (!user) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("user_settings").update({ theme: value }).eq("user_id", user.id);
  if (error) console.error("[theme] save failed:", error.message);
  return { ok: !error };
}
