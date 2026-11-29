/**
 * Error tracking settings in one place (docs/batch-plan-2026-11-29.md → W1
 * step 3). Sentry is off unless NEXT_PUBLIC_SENTRY_DSN is set, and then only
 * loaded in the browser, after the page is idle, as its own chunk.
 */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";

/** Share of errors sent (1 = all). The free tier allows 5k a month, plenty for a beta. */
export const ERROR_SAMPLE_RATE = 1;

/** No performance tracing: errors only. */
export const TRACES_SAMPLE_RATE = 0;

/** Keys whose values never leave the browser, wherever they appear in an event. */
const SECRET_KEY = /email|password|token|secret|cookie|authorization|session|solve|time_?ms|scramble/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

/**
 * Scrubs an event (or any JSON-ish value) before it's sent: no emails, no
 * auth material, no solve data. Pure, so it's unit-tested.
 */
export function scrub<T>(value: T, depth = 0): T {
  if (depth > 8) return "[deep]" as T;
  if (typeof value === "string") return value.replace(EMAIL, "[email]") as T;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SECRET_KEY.test(k) ? "[scrubbed]" : scrub(v, depth + 1);
    }
    return out as T;
  }
  return value;
}
