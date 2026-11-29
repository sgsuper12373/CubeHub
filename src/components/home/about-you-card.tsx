"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  LEVEL_LABEL,
  LEVELS,
  layoutForAbout,
  MAIN_PUZZLES,
  PUZZLE_LABEL,
  shouldAsk,
  type CuberLevel,
  type MainPuzzle,
} from "@/lib/companion/about";
import { saveHomeLayout } from "@/lib/home/actions";
import type { HomeLayout } from "@/lib/home/cards";
import { readLocalHomeLayout, writeLocalHomeLayout } from "@/lib/home/layout-storage";
import { cn } from "@/lib/utils";
import { useCompanionStore } from "@/stores/companion-store";

/**
 * Cubby's first-visit questions on Home (docs/batch-plan-2026-11-29.md → W5
 * step 2): two taps, both optional, closable. The answers put the cards that
 * fit first on Home (unless the cuber already ordered Home themselves) and
 * point Learn at their main puzzle. Asked once; changed later in Cubby's
 * settings. Behind the Cubby flag (it lives in Cubby's record).
 */
export function AboutYouCard({ signedIn, layout }: { signedIn: boolean; layout: HomeLayout | null }) {
  const router = useRouter();
  const hydrated = useCompanionStore((s) => s.hydrated);
  const about = useCompanionStore((s) => s.record.about ?? null);
  const mode = useCompanionStore((s) => s.record.settings.mode);
  const name = useCompanionStore((s) => s.record.settings.name);
  const [level, setLevel] = useState<CuberLevel | null>(null);
  const [puzzle, setPuzzle] = useState<MainPuzzle | null>(null);
  const [pending, start] = useTransition();

  if (!hydrated || mode === "off" || !shouldAsk(about)) return null;

  const skip = () => useCompanionStore.getState().setAbout({ level: null, puzzle: null, skipped: true });
  const done = () => {
    const answers = { level, puzzle, skipped: false };
    useCompanionStore.getState().setAbout(answers);
    const next = layoutForAbout(signedIn ? layout : readLocalHomeLayout(), answers);
    if (!next) return;
    if (!signedIn) {
      writeLocalHomeLayout(next);
      return;
    }
    start(async () => {
      const res = await saveHomeLayout(next);
      if (!res.error) router.refresh();
    });
  };

  return (
    <Card role="region" aria-labelledby="about-you-heading" data-testid="about-you" className="relative gap-3 px-4 lg:col-span-2">
      <button
        type="button"
        onClick={skip}
        aria-label="Not now"
        className="absolute top-3 right-3 flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>
      <div className="pr-8">
        <h2 id="about-you-heading" className="text-sm font-semibold text-foreground">
          Help {name} set up Home for you
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Two quick taps, both optional. Change them any time in Cubby&apos;s settings.</p>
      </div>
      <Pick legend="How do you solve right now?" options={LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} value={level} onChange={setLevel} />
      <Pick legend="Your main puzzle" options={MAIN_PUZZLES.map((p) => ({ value: p, label: PUZZLE_LABEL[p] }))} value={puzzle} onChange={setPuzzle} />
      <div className="flex gap-2">
        <Button size="sm" onClick={done} disabled={pending || (!level && !puzzle)}>
          Done
        </Button>
        <Button size="sm" variant="ghost" onClick={skip}>
          Not now
        </Button>
      </div>
    </Card>
  );
}

function Pick<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-muted-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              value === o.value ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:bg-muted",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
