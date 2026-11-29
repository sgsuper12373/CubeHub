import { afterEach, describe, expect, it, vi } from "vitest";

import batch from "@/data/daily-scrambles.json";
import { isDay } from "@/lib/daily/day";
import { batchRows, cronAuthorized, missingDays } from "@/lib/daily/loader";

describe("daily scramble loader: missing days", () => {
  it("lists every day in the horizon that isn't loaded, oldest first", () => {
    expect(missingDays(["2026-11-29", "2026-12-01"], "2026-11-29", 4)).toEqual(["2026-11-30", "2026-12-02"]);
  });
  it("a second run after loading them finds nothing to do", () => {
    const first = missingDays([], "2026-11-29", 60);
    expect(first).toHaveLength(60);
    expect(missingDays(first, "2026-11-29", 60)).toEqual([]);
  });
  it("ignores days before today and past the horizon", () => {
    expect(missingDays(["2026-11-01", "2027-06-01"], "2026-11-29", 2)).toEqual(["2026-11-29", "2026-11-30"]);
  });
  it("crosses month and year ends", () => {
    expect(missingDays([], "2026-12-31", 2)).toEqual(["2026-12-31", "2027-01-01"]);
  });
});

describe("daily scramble loader: cron auth", () => {
  const secret = "s3cret-s3cret-s3cret";
  it("accepts the Vercel bearer token", () => {
    expect(cronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
  });
  it("refuses a wrong, missing or partial token", () => {
    expect(cronAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(cronAuthorized(null, secret)).toBe(false);
    expect(cronAuthorized(secret, secret)).toBe(false);
  });
  it("stays closed while CRON_SECRET is unset or too short", () => {
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
    expect(cronAuthorized("Bearer ", "")).toBe(false);
    expect(cronAuthorized("Bearer short", "short")).toBe(false);
  });
});

describe("daily scramble loader: the route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns 401 without the secret, before touching the database", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret-s3cret-s3cret");
    const { GET } = await import("@/app/api/cron/daily-scrambles/route");
    const res = await GET(new Request("http://localhost/api/cron/daily-scrambles"));
    expect(res.status).toBe(401);
    const wrong = await GET(
      new Request("http://localhost/api/cron/daily-scrambles", { headers: { authorization: "Bearer nope" } }),
    );
    expect(wrong.status).toBe(401);
  });
  it("returns 503 with the secret but no service key", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret-s3cret-s3cret");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const { GET } = await import("@/app/api/cron/daily-scrambles/route");
    const res = await GET(
      new Request("http://localhost/api/cron/daily-scrambles", {
        headers: { authorization: "Bearer s3cret-s3cret-s3cret" },
      }),
    );
    expect(res.status).toBe(503);
  });
});

describe("daily scramble loader: the batch", () => {
  it("takes missing days from the batch and lists the ones it doesn't have", () => {
    const b = { "2026-11-29": "R U", "2026-11-30": "F2" };
    expect(batchRows(b, ["2026-11-30", "2026-12-01"])).toEqual({
      rows: [{ day: "2026-11-30", puzzle: "333", scramble: "F2" }],
      notInBatch: ["2026-12-01"],
      batchEnds: "2026-11-30",
    });
  });
  it("the shipped batch is well formed and lasts at least two years from the run", () => {
    const entries = Object.entries(batch as Record<string, string>);
    for (const [day, scramble] of entries) {
      expect(isDay(day)).toBe(true);
      expect(scramble).toMatch(/^([URFDLB]['2]? ?){15,30}$/);
    }
    expect(entries.length).toBeGreaterThan(730);
    expect(entries.at(-1)![0] >= "2028-11-29").toBe(true);
  });
});
