"use client";

import { useEffect } from "react";

import { SENTRY_DSN } from "@/lib/errors/config";

/**
 * Starts Sentry once the page is idle, so it catches uncaught errors and
 * rejections from then on without slowing the first load. Renders nothing,
 * and does nothing without NEXT_PUBLIC_SENTRY_DSN.
 */
export function ErrorReporter() {
  useEffect(() => {
    if (!SENTRY_DSN) return;
    const start = () => void import("@/lib/errors/sentry-client").then(({ initSentry }) => initSentry());
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(start, 2000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
