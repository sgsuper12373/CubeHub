import { describe, expect, it } from "vitest";

import { coachLine, COACH_LINES } from "@/lib/companion/coach";
import { decide, EMPTY_SESSION, type DirectorContext } from "@/lib/companion/director";
import { DEFAULT_SETTINGS } from "@/lib/companion/settings";

function ctx(over: Partial<DirectorContext> = {}, settings: Partial<typeof DEFAULT_SETTINGS> = {}): DirectorContext {
  return {
    phase: "inspecting",
    inInspection: true,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    session: EMPTY_SESSION,
    lastOpenedAt: null,
    now: 0,
    ...over,
  };
}

describe("inspection coach: the Director", () => {
  const coach = { kind: "coach" } as const;
  it("is off by default", () => {
    expect(DEFAULT_SETTINGS.inspectionCoach).toBe(false);
    expect(decide(coach, ctx())).toEqual({ show: false, reason: "coach-off" });
  });
  it("turned on, it speaks during inspection, even in Quiet mode", () => {
    expect(decide(coach, ctx({}, { inspectionCoach: true })).show).toBe(true);
    expect(decide(coach, ctx({}, { inspectionCoach: true, mode: "quiet" })).show).toBe(true);
  });
  it("never once the solve runs, and never with Cubby off", () => {
    expect(decide(coach, ctx({ phase: "running", inInspection: false }, { inspectionCoach: true })).show).toBe(false);
    expect(decide(coach, ctx({}, { inspectionCoach: true, mode: "off" })).show).toBe(false);
  });
  it("other candidates stay quiet in inspection, as before", () => {
    expect(decide({ kind: "requested", page: "timer" }, ctx({}, { inspectionCoach: true })).show).toBe(false);
  });
});

describe("inspection coach: the lines", () => {
  it("a hint at the start, then the 8 and 12 second calls", () => {
    expect(coachLine(0).atMs).toBe(0);
    expect(coachLine(7999).atMs).toBe(0);
    expect(coachLine(8000).text).toMatch(/^8 seconds/);
    expect(coachLine(11_999).atMs).toBe(8000);
    expect(coachLine(12_000).text).toMatch(/^12 seconds/);
    expect(coachLine(20_000).atMs).toBe(12_000);
  });
  it("one short line each, never about speed", () => {
    for (const l of COACH_LINES) {
      expect(l.text.length).toBeLessThanOrEqual(60);
      expect(l.text).not.toMatch(/slow|fast|hurry/i);
    }
  });
});
