import type { Metadata } from "next";
import Link from "next/link";

import { ReportCard } from "@/components/admin/report-card";
import { listReports, type ReportKind } from "@/lib/admin/reports";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports — Master Access", robots: { index: false, follow: false } };

const KINDS: { id: "all" | ReportKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "profile", label: "Profiles" },
  { id: "post", label: "Posts" },
  { id: "comment", label: "Comments" },
  { id: "club", label: "Clubs" },
];

/**
 * The report queue (docs/batch-plan-2026-11-29.md → W1 step 5): profile and
 * club reports together, open first. `?status=handled` shows closed ones,
 * `?kind=` filters. Admins only (the layout's requireAdmin, and every RPC).
 */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; kind?: string }>;
}) {
  const { status, kind } = await searchParams;
  const open = status !== "handled";
  const reports = await listReports(open);
  const shownKind = KINDS.some((k) => k.id === kind) ? (kind as (typeof KINDS)[number]["id"]) : "all";
  const shown = reports?.filter((r) => shownKind === "all" || r.kind === shownKind) ?? null;
  const href = (s: "open" | "handled", k: string) =>
    `/master-access/reports?${new URLSearchParams({ ...(s === "handled" ? { status: "handled" } : {}), ...(k !== "all" ? { kind: k } : {}) })}`;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="mt-1 text-muted-foreground">Profile and club reports. Hidden posts and comments are visible only to admins.</p>
      </header>

      <nav aria-label="Report filters" className="flex flex-wrap items-center gap-2 text-sm">
        {(["open", "handled"] as const).map((s) => (
          <Link
            key={s}
            href={href(s, shownKind)}
            aria-current={(s === "open") === open ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              (s === "open") === open ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s === "open" ? "Open" : "Handled"}
          </Link>
        ))}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        {KINDS.map((k) => (
          <Link
            key={k.id}
            href={href(open ? "open" : "handled", k.id)}
            aria-current={k.id === shownKind ? "true" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5",
              k.id === shownKind ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {k.label}
          </Link>
        ))}
      </nav>

      {shown === null ? (
        <p className="text-muted-foreground">
          The report queue needs its migration (<code>20261129000200_admin_reports.sql</code>). Until it&apos;s applied,
          read <code>profile_reports</code> and <code>club_reports</code> in the Supabase dashboard.
        </p>
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground">{open ? "Nothing to review. 🎉" : "No handled reports yet."}</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <ReportCard key={`${r.kind}:${r.id}`} report={r} />
          ))}
        </ul>
      )}
    </div>
  );
}
