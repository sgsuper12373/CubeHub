import "server-only";

import { getUser } from "@/lib/auth/dal";
import { getCompanionRecord } from "@/lib/companion/dal";
import { SHOW_CUBBY } from "@/lib/companion/flag";
import { getHomeSummary } from "@/lib/home/dal";
import { getLearnNav } from "@/lib/learn/public-dal";
import { suggestNextSet, type NextSet } from "@/lib/learn/next-set";

/**
 * The signed-in cuber's next set, from their own learning progress and the
 * cached Learn index. With Cubby on, their main puzzle from the first-visit
 * questions (lib/companion/about.ts) decides where a fresh start begins.
 */
export async function getNextSet(username: string): Promise<NextSet | null> {
  const [summary, nav, preferPuzzle] = await Promise.all([getHomeSummary(username), getLearnNav(), mainPuzzle()]);
  const names: Record<string, string> = {};
  for (const p of nav) for (const s of p.series) names[`${p.puzzle}/${s.slug}`] = s.name;
  return suggestNextSet(summary.learning, names, { preferPuzzle });
}

async function mainPuzzle(): Promise<string | null> {
  if (!SHOW_CUBBY) return null;
  const user = await getUser();
  if (!user) return null;
  return (await getCompanionRecord(user.id))?.about?.puzzle ?? null;
}
