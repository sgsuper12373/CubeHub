import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReportCard } from "@/components/admin/report-card";
import { banFromClub, makeProfilePrivate, resolveReport, setContentHidden } from "@/lib/admin/report-actions";
import type { AdminReport } from "@/lib/admin/reports";
import { confirm } from "@/stores/confirm-store";

vi.mock("@/lib/admin/report-actions", () => ({
  resolveReport: vi.fn(async () => ({ ok: true })),
  setContentHidden: vi.fn(async () => ({ ok: true })),
  makeProfilePrivate: vi.fn(async () => ({ ok: true })),
  banFromClub: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/stores/confirm-store", () => ({ confirm: vi.fn(async () => true) }));

const base: AdminReport = {
  kind: "post",
  id: "11111111-1111-4111-8111-111111111111",
  reason: "spam",
  note: "sells followers",
  status: "open",
  createdAt: "2026-11-29T10:00:00Z",
  handledAt: null,
  reporter: "riya",
  targetUserId: "22222222-2222-4222-8222-222222222222",
  targetUsername: "spammer",
  targetPublic: true,
  clubId: "33333333-3333-4333-8333-333333333333",
  clubSlug: "pune-cubers",
  clubName: "Pune Cubers",
  postId: "44444444-4444-4444-8444-444444444444",
  commentId: null,
  excerpt: "Buy followers here",
  hidden: false,
};

describe("ReportCard", () => {
  afterEach(() => vi.clearAllMocks());

  it("a post report: the excerpt, the club, and hide / private / ban", () => {
    render(<ReportCard report={base} />);
    expect(screen.getByText("Buy followers here")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pune Cubers" }).getAttribute("href")).toBe("/clubs/pune-cubers");
    for (const name of [/Reviewed/, /Dismiss/, /Hide post/, /Make profile private/, /Ban from club/]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });

  it("a profile report has no hide or ban", () => {
    render(<ReportCard report={{ ...base, kind: "profile", clubId: null, clubSlug: null, clubName: null, postId: null, excerpt: null }} />);
    expect(screen.queryByRole("button", { name: /Hide/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ban/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Make profile private/ })).toBeTruthy();
  });

  it("hidden content offers Show again; a private profile isn't offered Make private", () => {
    render(<ReportCard report={{ ...base, hidden: true, targetPublic: false }} />);
    expect(screen.getByRole("button", { name: /Show again/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Make profile private/ })).toBeNull();
  });

  it("Dismiss and Hide act straight away", async () => {
    render(<ReportCard report={base} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Dismiss/ })));
    expect(resolveReport).toHaveBeenCalledWith("post", base.id, "dismissed");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Hide post/ })));
    expect(setContentHidden).toHaveBeenCalledWith(base, true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("Ban and Make private ask first", async () => {
    render(<ReportCard report={base} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Ban from club/ })));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(banFromClub).toHaveBeenCalledWith(base.clubId, base.targetUserId);
    vi.mocked(confirm).mockResolvedValueOnce(false);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Make profile private/ })));
    expect(makeProfilePrivate).not.toHaveBeenCalled();
  });

  it("a handled report can be reopened", async () => {
    render(<ReportCard report={{ ...base, status: "reviewed", handledAt: "2026-11-29T11:00:00Z" }} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Reopen/ })));
    expect(resolveReport).toHaveBeenCalledWith("post", base.id, "open");
  });
});

describe("the admin area stays unlinked", () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.(tsx?|mdx?)$/.test(f) ? [p] : [];
    });
  }
  it("nothing outside the admin code links to /master-access (robots.ts only disallows it)", () => {
    const allowed = [/src\/app\/\(app\)\/master-access\//, /src\/components\/admin\//, /src\/lib\/admin\//, /src\/app\/robots\.ts$/];
    const offenders = files("src").filter(
      (f) => !allowed.some((a) => a.test(f)) && readFileSync(f, "utf8").includes("/master-access"),
    );
    expect(offenders).toEqual([]);
  });
});
