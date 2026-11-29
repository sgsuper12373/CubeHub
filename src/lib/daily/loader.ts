/**
 * The daily scramble loader (docs/batch-plan-2026-11-29.md → W3 step 4): a
 * daily cron tops the stored scrambles up to HORIZON_DAYS ahead, inserting
 * only the days that are missing, so running it twice changes nothing. Pure,
 * so the day arithmetic and the auth check are unit-tested.
 */
import { addDays } from "@/lib/daily/day";

/** How far ahead the cron keeps scrambles loaded. */
export const HORIZON_DAYS = 60;

/** Days from `today` to `today + horizon - 1` that aren't in `existing`, oldest first. */
export function missingDays(existing: Iterable<string>, today: string, horizon = HORIZON_DAYS): string[] {
  const have = new Set(existing);
  const out: string[] = [];
  for (let i = 0; i < horizon; i++) {
    const day = addDays(today, i);
    if (!have.has(day)) out.push(day);
  }
  return out;
}

/**
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. Refuses everything
 * when the secret isn't set, so the route is closed until it's configured.
 */
export function cronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  // Constant-time compare.
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/**
 * The rows to insert for `missing` days from the pre-generated batch, the
 * days the batch doesn't have (it needs regenerating), and its last day.
 */
export function batchRows(
  batch: Readonly<Record<string, string>>,
  missing: readonly string[],
): { rows: { day: string; puzzle: "333"; scramble: string }[]; notInBatch: string[]; batchEnds: string | null } {
  const rows: { day: string; puzzle: "333"; scramble: string }[] = [];
  const notInBatch: string[] = [];
  for (const day of missing) {
    const scramble = batch[day];
    if (scramble) rows.push({ day, puzzle: "333", scramble });
    else notInBatch.push(day);
  }
  const days = Object.keys(batch).sort();
  return { rows, notInBatch, batchEnds: days.length ? days[days.length - 1] : null };
}
