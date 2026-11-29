/**
 * The inspection coach's lines (docs/batch-plan-2026-11-29.md → W5 step 1):
 * one hint at the start of WCA inspection, then calls at 8 and 12 seconds,
 * as a judge would give them. Short, one line, never about the time so far.
 * Pure, so the schedule is unit-tested.
 */
export const COACH_LINES: readonly { atMs: number; text: string }[] = [
  { atMs: 0, text: "Find your cross first, then look for the first pair." },
  { atMs: 8000, text: "8 seconds. Plan your first moves." },
  { atMs: 12000, text: "12 seconds. Get ready to start." },
];

/** The line for this point of inspection: the last one whose time has come. */
export function coachLine(elapsedMs: number): { atMs: number; text: string } {
  let line = COACH_LINES[0];
  for (const l of COACH_LINES) if (elapsedMs >= l.atMs) line = l;
  return line;
}
