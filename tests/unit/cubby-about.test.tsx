import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AboutYouCard } from "@/components/home/about-you-card";
import { layoutForAbout, parseAbout, shouldAsk } from "@/lib/companion/about";
import { parseRecord } from "@/lib/companion/record";
import { DEFAULT_SETTINGS } from "@/lib/companion/settings";
import { readLocalHomeLayout } from "@/lib/home/layout-storage";
import { nextSetLine, suggestNextSet } from "@/lib/learn/next-set";
import { useCompanionStore } from "@/stores/companion-store";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/home/actions", () => ({ saveHomeLayout: vi.fn(async () => ({})) }));

describe("first-visit answers: storage", () => {
  it("parses good answers and drops junk", () => {
    expect(parseAbout({ level: "cfop", puzzle: "222", skipped: false })).toEqual({ level: "cfop", puzzle: "222", skipped: false });
    expect(parseAbout({ level: "expert", puzzle: "777" })).toBeNull();
    expect(parseAbout({ skipped: true })).toEqual({ level: null, puzzle: null, skipped: true });
    expect(parseAbout(null)).toBeNull();
  });
  it("rides along in Cubby's record, and older records without it still parse", () => {
    expect(parseRecord({ about: { level: "new" } }).about).toEqual({ level: "new", puzzle: null, skipped: false });
    expect(parseRecord({}).about).toBeUndefined();
  });
  it("asks once: not after answering, not after skipping", () => {
    expect(shouldAsk(null)).toBe(true);
    expect(shouldAsk({ level: "new", puzzle: null, skipped: false })).toBe(false);
    expect(shouldAsk({ level: null, puzzle: null, skipped: true })).toBe(false);
  });
});

describe("first-visit answers: a starting Home order", () => {
  it("puts the level's cards first and switches them on", () => {
    const l = layoutForAbout({ hidden: ["drill"], shown: [] }, { level: "cfop", puzzle: null, skipped: false })!;
    expect(l.order).toEqual(["drill", "learning", "stats"]);
    expect(l.hidden).not.toContain("drill");
    expect(l.shown).toEqual(expect.arrayContaining(["drill", "learning", "stats"]));
  });
  it("never overrides an order the cuber set themselves", () => {
    expect(layoutForAbout({ hidden: [], shown: [], order: ["tip"] }, { level: "fast", puzzle: null, skipped: false })).toBeNull();
  });
  it("no level, nothing to change", () => {
    expect(layoutForAbout(null, { level: null, puzzle: "222", skipped: false })).toBeNull();
  });
});

describe("first-visit answers: where Learn starts", () => {
  const names = { "333/pll": "PLL", "333/oll": "OLL", "222/beginner": "2x2 Beginner" };
  it("a 2x2 main puzzle starts on the 2x2 path", () => {
    const s = suggestNextSet([], names, { preferPuzzle: "222" })!;
    expect(s).toMatchObject({ puzzle: "222", slug: "beginner", kind: "start" });
    expect(nextSetLine(s)).toBe("Start with 2x2 Beginner.");
  });
  it("otherwise PLL, as before", () => {
    expect(suggestNextSet([], names)).toMatchObject({ puzzle: "333", slug: "pll" });
    expect(suggestNextSet([], names, { preferPuzzle: "777" })).toMatchObject({ puzzle: "333", slug: "pll" });
  });
});

describe("AboutYouCard", () => {
  beforeEach(() => {
    localStorage.clear();
    act(() => useCompanionStore.getState().hydrate({ settings: DEFAULT_SETTINGS, tours: {} }));
  });
  afterEach(() => vi.clearAllMocks());

  it("a guest answers: saved to Cubby's record, Home order saved in the browser, card gone", () => {
    render(<AboutYouCard signedIn={false} layout={null} />);
    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "Beginner method" }));
    fireEvent.click(screen.getByRole("button", { name: "2x2" }));
    act(() => fireEvent.click(done));
    expect(useCompanionStore.getState().record.about).toEqual({ level: "beginner", puzzle: "222", skipped: false });
    expect(readLocalHomeLayout()?.order).toEqual(["learning", "drill", "stats"]);
    expect(screen.queryByTestId("about-you")).toBeNull();
  });

  it("Not now: never asked again, nothing else changes", () => {
    render(<AboutYouCard signedIn={false} layout={null} />);
    act(() => fireEvent.click(screen.getAllByRole("button", { name: "Not now" })[0]));
    expect(useCompanionStore.getState().record.about).toEqual({ level: null, puzzle: null, skipped: true });
    expect(readLocalHomeLayout()).toBeNull();
    expect(screen.queryByTestId("about-you")).toBeNull();
  });

  it("hidden with Cubby off", () => {
    act(() => useCompanionStore.getState().hydrate({ settings: { ...DEFAULT_SETTINGS, mode: "off" }, tours: {} }));
    render(<AboutYouCard signedIn={false} layout={null} />);
    expect(screen.queryByTestId("about-you")).toBeNull();
  });
});
