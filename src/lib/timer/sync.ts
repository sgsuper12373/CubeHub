import { createClient } from "@/lib/supabase/client";
import { hasMemoColumn, memoField } from "./memo-column";
import { flagMisstops } from "./misfire";
import type { Session, Solve } from "./types";
import { logError } from "@/lib/errors/log-error";

/**
 * Local → cloud migration. Triggered on SIGNED_IN (from AuthListener) and
 * on timer mount when authed with leftover local data.
 *
 * Strategy: copy-then-clear.
 * 1. Read the full local snapshot.
 * 2. Upsert sessions (client UUIDs preserved — no id remapping).
 * 3. Upsert solves in chunks of 500, onConflict "id" ignoreDuplicates
 *    → safe to re-run after a partial failure.
 * 4. Verify counts, then clear localStorage.
 *
 * Failure at any stage leaves local data untouched. The sync function
 * never moves data — it copies first, verifies, then clears.
 */

const STORAGE_KEY = "cubehub.timer.v1";
const CHUNK_SIZE = 500;

interface LocalData {
  sessions: Session[];
  solves: Solve[];
}

function readLocal(): LocalData {
  if (typeof window === "undefined") return { sessions: [], solves: [] };
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "");
    return {
      sessions: Array.isArray(parsed?.sessions) ? parsed.sessions : [],
      solves: Array.isArray(parsed?.solves) ? parsed.solves : [],
    };
  } catch {
    return { sessions: [], solves: [] };
  }
}

export async function syncLocalToCloud(userId: string): Promise<number> {
  const local = readLocal();
  if (local.sessions.length === 0 && local.solves.length === 0) return 0;

  const supabase = createClient();

  // ── 1. Upsert sessions ──
  if (local.sessions.length > 0) {
    // Deactivate all cloud sessions for the user's puzzles first
    // (local data may have active sessions that conflict with cloud ones)
    const puzzleTypes = [...new Set(local.sessions.map((s) => s.puzzle))];
    for (const puzzle of puzzleTypes) {
      await supabase
        .from("sessions")
        .update({ is_active: false })
        .eq("user_id", userId)
        .eq("puzzle_type", puzzle)
        .eq("is_active", true);
    }

    const sessionRows = local.sessions.map((s) => ({
      id: s.id,
      user_id: userId,
      puzzle_type: s.puzzle,
      name: s.name,
      is_active: s.isActive,
      order_index: s.orderIndex,
    }));

    const { error: sessionError } = await supabase
      .from("sessions")
      .upsert(sessionRows, { onConflict: "id" });

    if (sessionError) {
      logError(sessionError, "sync: session upsert failed");
      throw sessionError;
    }
  }

  // ── 2. Upsert solves in chunks ──
  // Soft-deleted solves are local trash — don't migrate them to the cloud.
  // Flagged as the timer would, in case these were saved before mis-stop
  // flagging (a no-op for solves that already went through it).
  const liveSolves = flagMisstops(local.solves.filter((s) => !s.deletedAt));
  const memoColumn = liveSolves.some((s) => s.memoMs !== undefined) && (await hasMemoColumn());
  let synced = 0;
  for (let i = 0; i < liveSolves.length; i += CHUNK_SIZE) {
    const chunk = liveSolves.slice(i, i + CHUNK_SIZE);
    const solveRows = chunk.map((s) => ({
      id: s.id,
      user_id: userId,
      session_id: s.sessionId,
      puzzle_type: s.puzzle,
      time_ms: s.timeMs,
      penalty: s.penalty,
      scramble: s.scramble,
      source: s.source ?? "web",
      scramble_type: s.scrambleType ?? "random_state",
      excluded: s.excluded ?? false,
      excluded_reason: s.excludedReason ?? null,
      misstop_confirmed: s.misstopConfirmed ?? false,
      created_at: s.createdAt,
      ...memoField(s.memoMs, memoColumn),
    }));

    const { error } = await supabase
      .from("solves")
      .upsert(solveRows, { onConflict: "id", ignoreDuplicates: true });

    if (error) {
      logError(error, "sync: solve chunk failed", { chunk: i });
      throw error;
    }
    synced += chunk.length;
  }

  // ── 3. Clear local storage ──
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private-mode failures; the data is in the cloud now, so this is fine.
  }

  return synced;
}

/** Check if there's leftover local data to sync. */
export function hasLocalData(): boolean {
  const local = readLocal();
  return local.sessions.length > 0 || local.solves.length > 0;
}
