"use client";

import { Check, RotateCcw } from "lucide-react";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { setFeedbackHandled } from "@/lib/admin/report-actions";
import type { AdminFeedback } from "@/lib/admin/reports";
import { toast } from "@/stores/toast-store";

/** One beta feedback note, with "Handled" (or "Reopen"). */
export function FeedbackRow({ note: f }: { note: AdminFeedback }) {
  const [busy, start] = useTransition();
  const toggle = () =>
    start(async () => {
      const res = await setFeedbackHandled(f.id, f.handledAt === null);
      if (!res.ok) toast({ kind: "error", message: res.error, durationMs: 5000 });
    });
  return (
    <li className="rounded-xl border border-border bg-card p-4" aria-busy={busy}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="font-medium text-foreground">
          {f.username ? `@${f.username}` : "Guest"} <span className="font-normal text-muted-foreground">on {f.page || "—"}</span>
        </p>
        <time className="text-xs text-muted-foreground" dateTime={f.createdAt}>
          {new Date(f.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </div>
      <p className="mt-2 text-sm whitespace-pre-wrap text-foreground">{f.message}</p>
      <p className="mt-2 truncate text-xs text-muted-foreground" title={f.userAgent}>
        {f.userAgent}
      </p>
      <Button size="sm" variant="outline" className="mt-3" disabled={busy} onClick={toggle}>
        {f.handledAt ? <RotateCcw className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
        {f.handledAt ? "Reopen" : "Handled"}
      </Button>
    </li>
  );
}
