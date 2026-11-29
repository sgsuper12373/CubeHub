/**
 * Cubby's first-visit questions (docs/batch-plan-2026-11-29.md → W5 step 2;
 * docs/cubby-cubing-companion.md → onboarding): two optional questions,
 * kept in Cubby's record (so they sync like Cubby's settings), and used for
 * a starting Home order and Learn's first suggestion. Pure, so it's
 * unit-tested.
 */
import type { CardId, HomeLayout } from "@/lib/home/cards";

export const LEVELS = ["new", "beginner", "cfop", "fast"] as const;
export const MAIN_PUZZLES = ["333", "222"] as const;

export type CuberLevel = (typeof LEVELS)[number];
export type MainPuzzle = (typeof MAIN_PUZZLES)[number];

/** The answers, or `skipped` when the cuber closed the card without answering. */
export type CuberAbout = { level: CuberLevel | null; puzzle: MainPuzzle | null; skipped: boolean };

export const LEVEL_LABEL: Record<CuberLevel, string> = {
  new: "I can't solve it yet",
  beginner: "Beginner method",
  cfop: "Learning CFOP",
  fast: "Full CFOP, Roux or ZZ",
};

export const PUZZLE_LABEL: Record<MainPuzzle, string> = { "333": "3x3", "222": "2x2" };

function oneOf<T extends string>(values: readonly T[], v: unknown): T | null {
  return (values as readonly unknown[]).includes(v) ? (v as T) : null;
}

/** A stored value, or null when there's nothing usable. */
export function parseAbout(raw: unknown): CuberAbout | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const about: CuberAbout = { level: oneOf(LEVELS, v.level), puzzle: oneOf(MAIN_PUZZLES, v.puzzle), skipped: v.skipped === true };
  return about.level || about.puzzle || about.skipped ? about : null;
}

/** Whether to ask: never answered, never skipped. */
export function shouldAsk(about: CuberAbout | null): boolean {
  return about === null;
}

/** The cards that come first on Home for each level. */
export const LEVEL_FIRST_CARDS: Record<CuberLevel, readonly CardId[]> = {
  new: ["learning", "playground", "tip"],
  beginner: ["learning", "drill", "stats"],
  cfop: ["drill", "learning", "stats"],
  fast: ["daily", "stats", "drill"],
};

/**
 * A starting Home layout from the answers: the level's cards first (switched
 * on if the defaults leave them off). Null, so nothing is saved, when there's
 * no level or the cuber already ordered Home themselves: their own order wins.
 */
export function layoutForAbout(layout: HomeLayout | null, about: CuberAbout | null): HomeLayout | null {
  if (!about?.level || (layout?.order?.length ?? 0) > 0) return null;
  const first = LEVEL_FIRST_CARDS[about.level];
  const hidden = (layout?.hidden ?? []).filter((id) => !first.includes(id as CardId));
  const shown = [...new Set([...(layout?.shown ?? []), ...first])];
  return { hidden, shown, order: [...first] };
}
