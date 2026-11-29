/**
 * Beta feedback (docs/batch-plan-2026-11-29.md → W1 step 4): the rules the
 * form and the server action share. Pure, so they're unit-tested; the
 * database enforces the same limits in submit_feedback().
 */
import { createHash } from "node:crypto";

import { FEEDBACK_MAX } from "./limits";

export { FEEDBACK_MAX };

/** Why a note can't be sent, or null when it can. */
export function feedbackProblem(message: unknown): string | null {
  if (typeof message !== "string" || message.trim().length === 0) return "Write a few words first.";
  if (message.trim().length > FEEDBACK_MAX) return `Keep it under ${FEEDBACK_MAX.toLocaleString("en-IN")} characters.`;
  return null;
}

/**
 * A guest's sender id for the daily limit: the IP hashed with the day, so the
 * raw address is never stored and two days can't be linked. 64 hex chars.
 */
export function senderHash(ip: string, day: string): string {
  return createHash("sha256").update(`cuberhub-feedback:${day}:${ip}`).digest("hex");
}

/** Only a path from this site, never a full URL (no query strings with tokens). */
export function cleanPage(page: unknown): string {
  if (typeof page !== "string" || !page.startsWith("/") || page.startsWith("//")) return "";
  return page.split(/[?#]/)[0].slice(0, 300);
}
