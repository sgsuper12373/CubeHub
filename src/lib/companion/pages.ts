/**
 * Which companion page a pathname is: one content file (and one tour) per
 * page. Pages without a content file get the dock but no tour or greeting.
 */
export const COMPANION_PAGES = ["timer", "learn", "learn-series", "drill", "playground", "stats", "profile", "settings"] as const;
export type CompanionPage = (typeof COMPANION_PAGES)[number];

export function companionPageFor(pathname: string, ownUsername: string | null = null): CompanionPage | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/timer") return "timer";
  if (path === "/stats") return "stats";
  if (path === "/settings") return "settings";
  // Only your own profile: the tour is about making it yours.
  const profile = /^\/profile\/([^/]+)$/.exec(path);
  if (profile) {
    return ownUsername && decodeURIComponent(profile[1]).toLowerCase() === ownUsername.toLowerCase() ? "profile" : null;
  }
  if (path === "/playground") return "playground";
  if (path === "/learn") return "learn";
  const learn = /^\/learn\/[^/]+\/([^/]+)$/.exec(path);
  if (learn) return learn[1] === "drill" ? "drill" : "learn-series";
  return null;
}
