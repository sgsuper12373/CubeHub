import { SENTRY_DSN } from "@/lib/errors/config";

/**
 * Report an error: always to the console (Vercel's logs on the server), and to
 * Sentry from the browser when NEXT_PUBLIC_SENTRY_DSN is set. `where` names the
 * place it happened ("error-boundary", "timer.sync"); `extra` is scrubbed
 * before it's sent. Never throws.
 */
export function logError(error: unknown, where: string, extra?: Record<string, unknown>): void {
  console.error(`[${where}]`, error);
  if (!SENTRY_DSN || typeof window === "undefined") return;
  void import("@/lib/errors/sentry-client")
    .then(({ initSentry }) => initSentry())
    .then((Sentry) => {
      Sentry?.captureException(error, { tags: { where }, extra });
    })
    .catch(() => {});
}
