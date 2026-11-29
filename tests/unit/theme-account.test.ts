import { afterEach, describe, expect, it, vi } from "vitest";

import { saveThemeToAccount } from "@/lib/actions/theme";
import { setTheme } from "@/lib/theme";
import { accountTheme, themeSyncStep } from "@/lib/theme-account";

vi.mock("@/lib/actions/theme", () => ({ saveThemeToAccount: vi.fn(async () => ({ ok: true })) }));

describe("theme on the account: the stored value", () => {
  it("accepts the three choices", () => {
    expect(accountTheme("slate")).toBe("slate");
    expect(accountTheme("paper")).toBe("paper");
    expect(accountTheme("system")).toBe("system");
  });
  it("treats the old never-chosen default and junk as unset", () => {
    expect(accountTheme("dark")).toBeNull();
    expect(accountTheme("light")).toBeNull();
    expect(accountTheme(null)).toBeNull();
    expect(accountTheme(3)).toBeNull();
  });
});

describe("theme on the account: what a page load does", () => {
  it("the account wins over a device that hasn't caught up", () => {
    expect(themeSyncStep("paper", "slate")).toEqual({ kind: "apply", theme: "paper" });
    expect(themeSyncStep("system", "paper")).toEqual({ kind: "apply", theme: "system" });
  });
  it("nothing to do when they match", () => {
    expect(themeSyncStep("slate", "slate")).toEqual({ kind: "none" });
  });
  it("a first choice on this device is saved up when the account has none", () => {
    expect(themeSyncStep(null, "paper")).toEqual({ kind: "upload", theme: "paper" });
  });
  it("the untouched default isn't saved", () => {
    expect(themeSyncStep(null, "system")).toEqual({ kind: "none" });
  });
});

describe("setTheme", () => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;

  afterEach(() => {
    vi.clearAllMocks();
    document.cookie = "sb-test-auth-token=; max-age=0; path=/";
  });

  const flush = () => new Promise((r) => setTimeout(r, 0));

  it("signed in: writes the cookie and saves to the account", async () => {
    document.cookie = "sb-test-auth-token=x; path=/";
    setTheme("paper");
    await vi.waitFor(() => expect(saveThemeToAccount).toHaveBeenCalledWith("paper"));
    expect(document.cookie).toContain("cubehub-theme=paper");
    expect(document.documentElement.dataset.theme).toBe("paper");
  });
  it("signed out: the cookie only", async () => {
    setTheme("slate");
    await flush();
    expect(saveThemeToAccount).not.toHaveBeenCalled();
    expect(document.cookie).toContain("cubehub-theme=slate");
  });
  it("sync: false (applying the account's own value) doesn't save it back", async () => {
    document.cookie = "sb-test-auth-token=x; path=/";
    setTheme("paper", { sync: false });
    await flush();
    expect(saveThemeToAccount).not.toHaveBeenCalled();
  });
});
