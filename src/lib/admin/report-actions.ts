"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * The admin report queue's actions. Each re-checks admin rights here and in
 * the database function, so a stale page or a forged call can't act.
 */

export type AdminActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function call(fn: string, args: Record<string, unknown>, path: string): Promise<AdminActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Admins only." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: error.message };
  revalidatePath(path);
  return { ok: true };
}

export async function resolveReport(kind: string, id: string, status: "reviewed" | "dismissed" | "open"): Promise<AdminActionResult> {
  if (!UUID.test(id) || !["profile", "club", "post", "comment"].includes(kind)) return { ok: false, error: "Bad report." };
  return call("admin_resolve_report", { p_kind: kind, p_id: id, p_status: status }, "/master-access/reports");
}

export async function setContentHidden(target: { postId?: string | null; commentId?: string | null }, hidden: boolean): Promise<AdminActionResult> {
  const postId = target.postId && UUID.test(target.postId) ? target.postId : null;
  const commentId = target.commentId && UUID.test(target.commentId) ? target.commentId : null;
  if (!postId && !commentId) return { ok: false, error: "Nothing to hide." };
  return call("admin_set_hidden", { p_post: commentId ? null : postId, p_comment: commentId, p_hidden: hidden }, "/master-access/reports");
}

export async function makeProfilePrivate(userId: string): Promise<AdminActionResult> {
  if (!UUID.test(userId)) return { ok: false, error: "Bad user." };
  return call("admin_make_private", { p_user: userId }, "/master-access/reports");
}

export async function banFromClub(clubId: string, userId: string): Promise<AdminActionResult> {
  if (!UUID.test(clubId) || !UUID.test(userId)) return { ok: false, error: "Bad club or user." };
  return call("admin_ban_from_club", { p_club: clubId, p_user: userId }, "/master-access/reports");
}

export async function setFeedbackHandled(id: number, handled: boolean): Promise<AdminActionResult> {
  if (!Number.isInteger(id) || id < 1) return { ok: false, error: "Bad note." };
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Admins only." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("feedback")
    .update({ handled_at: handled ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/master-access/feedback");
  return { ok: true };
}
