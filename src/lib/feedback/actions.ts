"use server";

import { headers } from "next/headers";

import { istDay } from "@/lib/daily/day";
import { createClient } from "@/lib/supabase/server";
import { clientIp } from "@/lib/waitlist/validate";

import { cleanPage, feedbackProblem, senderHash } from "./validate";

export type FeedbackResult = { ok: true } | { ok: false; error: string };

/**
 * Sends a beta feedback note through `submit_feedback()` (migration
 * 20261129000100_feedback.sql), with the cuber's own client: the database does
 * the limits. `website` is a honeypot: people never see it, bots fill it in,
 * and they get a success that stores nothing.
 */
export async function sendFeedback(input: { message: unknown; page?: unknown; website?: unknown }): Promise<FeedbackResult> {
  const problem = feedbackProblem(input.message);
  if (problem) return { ok: false, error: problem };
  if (typeof input.website === "string" && input.website.trim() !== "") return { ok: true };

  const h = await headers();
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_feedback", {
    p_message: (input.message as string).trim(),
    p_page: cleanPage(input.page),
    p_user_agent: (h.get("user-agent") ?? "").slice(0, 400),
    p_ip_hash: senderHash(clientIp(h), istDay()),
  });
  if (!error) return { ok: true };
  if (error.hint === "rate_limited" || error.hint === "too_long") return { ok: false, error: error.message };
  // PGRST202: the function doesn't exist yet (migration not applied).
  if (error.code === "PGRST202") return { ok: false, error: "Feedback isn't switched on yet. Please try again soon." };
  console.error("[feedback]", error);
  return { ok: false, error: "Couldn't send that. Please try again." };
}
