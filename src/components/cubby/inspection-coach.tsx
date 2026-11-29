"use client";

import { useEffect, useState } from "react";

import { ask } from "@/components/cubby/companion-actions";
import { coachLine } from "@/lib/companion/coach";
import { useTimerStore } from "@/stores/timer-store";

/**
 * The inspection coach (docs/batch-plan-2026-11-29.md → W5 step 1): with the
 * setting on, a one-line hint during WCA inspection, changing at 8 and 12
 * seconds. Low on the screen, clear of the time and the scramble, and
 * `pointer-events-none`, so it can never catch a tap or a key: inspection
 * input goes straight to the timer as always. Gone the moment the solve starts.
 */
export function InspectionCoach() {
  const startedAt = useTimerStore((s) => (s.phase === "inspecting" ? s.inspectionStartedAt : null));
  const [state, setState] = useState<{ elapsed: number; allowed: boolean }>({ elapsed: 0, allowed: false });

  useEffect(() => {
    if (startedAt === null) return;
    // The Director decides on each tick, so turning the setting off mid-inspection hides it.
    // The timer store keeps performance.now() readings, never Date.now().
    const tick = () => setState({ elapsed: performance.now() - startedAt, allowed: ask({ kind: "coach" }).show });
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      setState({ elapsed: 0, allowed: false });
    };
  }, [startedAt]);
  const { elapsed, allowed } = state;

  if (startedAt === null || !allowed) return null;
  const line = coachLine(elapsed);
  return (
    <div
      data-cubby-coach
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 md:bottom-10"
    >
      <p key={line.atMs} className="max-w-sm rounded-full border border-border bg-popover/95 px-4 py-2 text-center text-sm text-popover-foreground shadow-sm">
        {line.text}
      </p>
    </div>
  );
}
