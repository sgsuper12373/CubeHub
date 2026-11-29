"use client";

import { ERROR_SAMPLE_RATE, scrub, SENTRY_DSN, TRACES_SAMPLE_RATE } from "@/lib/errors/config";

type SentryModule = typeof import("@sentry/browser");

let loading: Promise<SentryModule | null> | null = null;

/**
 * Loads and starts Sentry once, or resolves to null when there's no DSN (or it
 * fails to load: error tracking must never break the page). A dynamic import,
 * so Sentry isn't in any page's first-load JavaScript.
 */
export function initSentry(): Promise<SentryModule | null> {
  if (!SENTRY_DSN || typeof window === "undefined") return Promise.resolve(null);
  loading ??= import("@sentry/browser")
    .then((Sentry) => {
      Sentry.init({
        dsn: SENTRY_DSN,
        sampleRate: ERROR_SAMPLE_RATE,
        tracesSampleRate: TRACES_SAMPLE_RATE,
        sendDefaultPii: false,
        environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
        // Console breadcrumbs can carry anything a component logged.
        beforeBreadcrumb: (crumb) => (crumb.category === "console" ? null : scrub(crumb)),
        beforeSend: (event) => {
          // No user identity beyond what Sentry needs to count users: drop it all.
          delete event.user;
          if (event.request) {
            delete event.request.cookies;
            delete event.request.headers;
          }
          return scrub(event);
        },
      });
      return Sentry;
    })
    .catch(() => null);
  return loading;
}
