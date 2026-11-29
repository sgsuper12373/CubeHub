import { afterEach, describe, expect, it, vi } from "vitest";

import { scrub } from "@/lib/errors/config";

vi.mock("@/lib/errors/sentry-client", () => ({ initSentry: vi.fn(async () => ({ captureException: capture })) }));
const capture = vi.fn();

describe("error scrubbing", () => {
  it("removes emails, auth material and solve data, at any depth", () => {
    const event = {
      message: "failed for riya@example.com",
      extra: { token: "abc", nested: { scramble: "R U", timeMs: 12000, ok: "fine" } },
      breadcrumbs: [{ data: { Authorization: "Bearer x", url: "/timer" } }],
    };
    expect(scrub(event)).toEqual({
      message: "failed for [email]",
      extra: { token: "[scrubbed]", nested: { scramble: "[scrubbed]", timeMs: "[scrubbed]", ok: "fine" } },
      breadcrumbs: [{ data: { Authorization: "[scrubbed]", url: "/timer" } }],
    });
  });
  it("leaves plain values alone", () => {
    expect(scrub(3)).toBe(3);
    expect(scrub(null)).toBeNull();
  });
});

describe("logError", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    capture.mockClear();
  });

  it("only logs to the console without a DSN", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { logError } = await import("@/lib/errors/log-error");
    logError(new Error("boom"), "test");
    await new Promise((r) => setTimeout(r, 0));
    expect(spy).toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("sends to Sentry when the DSN is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { logError } = await import("@/lib/errors/log-error");
    const err = new Error("boom");
    logError(err, "test", { digest: "d1" });
    await vi.waitFor(() => expect(capture).toHaveBeenCalledWith(err, { tags: { where: "test" }, extra: { digest: "d1" } }));
    spy.mockRestore();
  });
});
