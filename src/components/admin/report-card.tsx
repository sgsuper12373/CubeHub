"use client";

import { EyeOff, Eye, Lock, Ban, Check, X, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  banFromClub,
  makeProfilePrivate,
  resolveReport,
  setContentHidden,
  type AdminActionResult,
} from "@/lib/admin/report-actions";
import type { AdminReport } from "@/lib/admin/reports";
import { confirm } from "@/stores/confirm-store";
import { toast } from "@/stores/toast-store";

const KIND_LABEL: Record<AdminReport["kind"], string> = {
  profile: "Profile",
  club: "Club",
  post: "Club post",
  comment: "Comment",
};

/** One report in the admin queue, with the actions that fit its kind. */
export function ReportCard({ report: r }: { report: AdminReport }) {
  const [busy, start] = useTransition();

  const run = (label: string, fn: () => Promise<AdminActionResult>, ask?: { title: string; body: string }) =>
    start(async () => {
      if (ask && !(await confirm({ ...ask, confirmLabel: label, destructive: true }))) return;
      const res = await fn();
      toast(
        res.ok
          ? { kind: "info", message: `${label}: done.`, durationMs: 2500 }
          : { kind: "error", message: res.error, durationMs: 5000 },
      );
    });

  const content = r.postId || r.commentId;
  const open = r.status === "open";

  return (
    <li className="rounded-xl border border-border bg-card p-4" aria-busy={busy}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">
          {KIND_LABEL[r.kind]} · <span className="capitalize">{r.reason}</span>
          {r.hidden && <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">Hidden</span>}
          {!open && <span className="ml-2 text-xs font-normal text-muted-foreground capitalize">{r.status}</span>}
        </p>
        <time className="text-xs text-muted-foreground" dateTime={r.createdAt}>
          {new Date(r.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </div>

      <dl className="mt-2 grid gap-1 text-sm text-muted-foreground sm:grid-cols-[auto_1fr] sm:gap-x-3">
        <dt>Reported by</dt>
        <dd className="text-foreground">{r.reporter ? `@${r.reporter}` : "—"}</dd>
        <dt>{r.kind === "profile" ? "Profile" : r.kind === "club" ? "Club owner" : "Author"}</dt>
        <dd>
          {r.targetUsername ? (
            <Link href={`/profile/${r.targetUsername}`} className="text-foreground hover:underline">
              @{r.targetUsername}
            </Link>
          ) : (
            "—"
          )}
          {r.targetPublic === false && " (private)"}
        </dd>
        {r.clubSlug && (
          <>
            <dt>Club</dt>
            <dd>
              <Link href={`/clubs/${r.clubSlug}`} className="text-foreground hover:underline">
                {r.clubName}
              </Link>
            </dd>
          </>
        )}
        {r.note && (
          <>
            <dt>Note</dt>
            <dd className="text-foreground">{r.note}</dd>
          </>
        )}
      </dl>
      {r.excerpt && (
        <blockquote className="mt-3 border-l-2 border-border pl-3 text-sm whitespace-pre-wrap text-foreground">{r.excerpt}</blockquote>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {open ? (
          <>
            <Button size="sm" disabled={busy} onClick={() => run("Mark reviewed", () => resolveReport(r.kind, r.id, "reviewed"))}>
              <Check className="size-4" aria-hidden /> Reviewed
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run("Dismiss", () => resolveReport(r.kind, r.id, "dismissed"))}>
              <X className="size-4" aria-hidden /> Dismiss
            </Button>
          </>
        ) : (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run("Reopen", () => resolveReport(r.kind, r.id, "open"))}>
            <RotateCcw className="size-4" aria-hidden /> Reopen
          </Button>
        )}
        {content &&
          (r.hidden ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run("Show again", () => setContentHidden(r, false))}>
              <Eye className="size-4" aria-hidden /> Show again
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run("Hide", () => setContentHidden(r, true))}>
              <EyeOff className="size-4" aria-hidden /> Hide {r.commentId ? "comment" : "post"}
            </Button>
          ))}
        {r.targetUserId && r.targetPublic !== false && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              run("Make private", () => makeProfilePrivate(r.targetUserId!), {
                title: `Make @${r.targetUsername ?? "this cuber"} private?`,
                body: "Only their approved followers will see their profile. They can make it public again in Settings.",
              })
            }
          >
            <Lock className="size-4" aria-hidden /> Make profile private
          </Button>
        )}
        {r.clubId && r.targetUserId && r.kind !== "club" && (
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() =>
              run("Ban", () => banFromClub(r.clubId!, r.targetUserId!), {
                title: `Ban @${r.targetUsername ?? "this cuber"} from ${r.clubName ?? "the club"}?`,
                body: "They're removed and can't rejoin. The club's owner or admins can unban them.",
              })
            }
          >
            <Ban className="size-4" aria-hidden /> Ban from club
          </Button>
        )}
      </div>
    </li>
  );
}
