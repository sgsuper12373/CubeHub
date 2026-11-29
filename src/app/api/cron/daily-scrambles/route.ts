import { createClient } from "@supabase/supabase-js";

import batch from "@/data/daily-scrambles.json";
import { istDay } from "@/lib/daily/day";
import { batchRows, cronAuthorized, HORIZON_DAYS, missingDays } from "@/lib/daily/loader";

/**
 * Tops the daily scrambles up to 60 days ahead (Vercel Cron, once a day; the
 * schedule is in vercel.json). The scrambles come from src/data/daily-scrambles.json,
 * a pre-generated random-state batch (scripts/generate-daily-scrambles.mjs --json):
 * cubing.js isn't bundled on the server (src/lib/cubing/runtime.ts), and a fixed
 * batch keeps a day's scramble the same whoever loads it. Inserts only missing
 * days (`on conflict do nothing`), so a day already loaded keeps its scramble
 * and a second run inserts nothing. The response says when the batch runs out.
 *
 * Needs CRON_SECRET (Vercel sends it as a bearer token) and
 * SUPABASE_SERVICE_ROLE_KEY (clients can't insert scrambles). `?dry=1` reads
 * with the anon key and writes nothing.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  const dry = new URL(request.url).searchParams.get("dry") === "1";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = dry ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY : process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return Response.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not set" }, { status: 503, headers });
  }
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const today = istDay();
  const { data, error } = await supabase.from("daily_scrambles").select("day").gte("day", today);
  if (error) return Response.json({ error: error.message }, { status: 502, headers });
  const missing = missingDays((data ?? []).map((r) => r.day as string), today, HORIZON_DAYS);

  const { rows, notInBatch, batchEnds } = batchRows(batch as Record<string, string>, missing);
  if (dry || rows.length === 0) {
    return Response.json({ dry, wouldInsert: rows.length, notInBatch, batchEnds }, { headers });
  }

  const { error: insertError, count } = await supabase
    .from("daily_scrambles")
    .upsert(rows, { onConflict: "day", ignoreDuplicates: true, count: "exact" });
  if (insertError) return Response.json({ error: insertError.message }, { status: 502, headers });
  return Response.json({ inserted: count ?? rows.length, notInBatch, batchEnds }, { headers });
}
