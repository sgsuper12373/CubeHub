import type { Metadata } from "next";
import Link from "next/link";

import { FeedbackRow } from "@/components/admin/feedback-row";
import { listFeedback } from "@/lib/admin/reports";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Feedback — Master Access", robots: { index: false, follow: false } };

/** Beta feedback notes (the Feedback button), newest first; `?status=handled` for the done ones. */
export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const open = status !== "handled";
  const notes = await listFeedback(open);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Feedback</h1>
        <p className="mt-1 text-muted-foreground">Notes from the Feedback button, with the page they were sent from.</p>
      </header>
      <nav aria-label="Feedback filters" className="flex gap-2 text-sm">
        {(["open", "handled"] as const).map((s) => (
          <Link
            key={s}
            href={s === "open" ? "/master-access/feedback" : "/master-access/feedback?status=handled"}
            aria-current={(s === "open") === open ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              (s === "open") === open ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s === "open" ? "New" : "Handled"}
          </Link>
        ))}
      </nav>
      {notes === null ? (
        <p className="text-muted-foreground">
          Needs the migrations <code>20261129000100_feedback.sql</code> and <code>20261129000200_admin_reports.sql</code>.
        </p>
      ) : notes.length === 0 ? (
        <p className="text-muted-foreground">{open ? "No new feedback." : "Nothing handled yet."}</p>
      ) : (
        <ul className="space-y-3">
          {notes.map((n) => (
            <FeedbackRow key={n.id} note={n} />
          ))}
        </ul>
      )}
    </div>
  );
}
