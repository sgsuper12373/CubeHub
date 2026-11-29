import "server-only";

import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * The admin report queue's reads (migration 20261129000200_admin_reports.sql).
 * The RPCs check is_admin() themselves; requireAdmin() here fails fast. Both
 * return `null` when the migration isn't applied yet, so the page can say so.
 */

export type ReportKind = "profile" | "club" | "post" | "comment";

export type AdminReport = {
  kind: ReportKind;
  id: string;
  reason: string;
  note: string | null;
  status: "open" | "reviewed" | "dismissed";
  createdAt: string;
  handledAt: string | null;
  reporter: string | null;
  targetUserId: string | null;
  targetUsername: string | null;
  targetPublic: boolean | null;
  clubId: string | null;
  clubSlug: string | null;
  clubName: string | null;
  postId: string | null;
  commentId: string | null;
  excerpt: string | null;
  hidden: boolean;
};

export type AdminFeedback = {
  id: number;
  message: string;
  page: string;
  userAgent: string;
  username: string | null;
  createdAt: string;
  handledAt: string | null;
};

type RawReport = {
  kind: ReportKind;
  id: string;
  reason: string;
  note: string | null;
  status: AdminReport["status"];
  created_at: string;
  handled_at: string | null;
  reporter: string | null;
  target_user_id: string | null;
  target_username: string | null;
  target_public: boolean | null;
  club_id: string | null;
  club_slug: string | null;
  club_name: string | null;
  post_id: string | null;
  comment_id: string | null;
  excerpt: string | null;
  hidden: boolean;
};

export async function listReports(open: boolean): Promise<AdminReport[] | null> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_reports", { p_open: open });
  if (error) return null;
  return ((data ?? []) as RawReport[]).map((r) => ({
    kind: r.kind,
    id: r.id,
    reason: r.reason,
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
    handledAt: r.handled_at,
    reporter: r.reporter,
    targetUserId: r.target_user_id,
    targetUsername: r.target_username,
    targetPublic: r.target_public,
    clubId: r.club_id,
    clubSlug: r.club_slug,
    clubName: r.club_name,
    postId: r.post_id,
    commentId: r.comment_id,
    excerpt: r.excerpt,
    hidden: r.hidden,
  }));
}

export async function listFeedback(open: boolean): Promise<AdminFeedback[] | null> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_feedback", { p_open: open });
  if (error) return null;
  type Raw = { id: number; message: string; page: string; user_agent: string; username: string | null; created_at: string; handled_at: string | null };
  return ((data ?? []) as Raw[]).map((f) => ({
    id: f.id,
    message: f.message,
    page: f.page,
    userAgent: f.user_agent,
    username: f.username,
    createdAt: f.created_at,
    handledAt: f.handled_at,
  }));
}
