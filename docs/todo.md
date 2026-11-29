# To-do (Claude's list)

Work Claude can pick up without the founder, and improvement ideas. Anything that needs the
founder (dashboards, accounts, decisions, hand checks) is in `founder-checklist.md`. What was
built, and when, is in `implementationlog.md`. Rewritten 2026-11-25, checked 2026-11-29; the earlier version, with
its completed history, is in git.

---

## Ready to do

1. **Sticker colours in the cubing.js 3D players** (the last theme follow-up). **Blocked on cubing.js**
   (2026-11-29): 0.56 has no colour API for Cube3D or PG3D; see `decisions.md` → Themed sticker
   colours. Next step: ask upstream for a colour-scheme option. Needs cubing's
   experimental stickering API, and `playground-swipe.spec.ts` reads cubing's default colours
   pixel by pixel, so those checks would need the themed colours too. Hardcoded colours on the
   stats and profile pages are done (2026-11-25).

## Improvement ideas

Ordered by value for effort.

1. **Daily scramble, later:** 2x2 and OH dailies (after the beta). The share image, Friends tab
   and the scramble cron are on `feat/daily-2` (2026-11-29).
2. **Smart cube and Stackmat support.** cubing.js has Bluetooth for GAN and other smart cubes.
   This is bigger work, and Chrome/Android only.
3. **Unused indexes:** revisit a month into the beta with the query in `database.md` → Indexes
   review. (The foreign-key indexes are on `chore/db-indexes`, 2026-11-29.)
4. **Challenge on the same scramble** from Compare: the first slice of Compete (founder,
   2026-10-15: later).
5. **WCA ID verification** (WCA OAuth). Until then, IDs show only to their owner.

## Found during the 2026-11-29 run

1. **The machine's clock is about 5h20m fast** (local 01:04 UTC vs Supabase 19:45 UTC on
   2026-11-28). Fresh Supabase sessions look expired locally, so every signed-in e2e test fails
   on this machine. Fix the system clock (NTP), then re-run the signed-in specs.
2. **Four SQL tests don't pass on `main` alone either** (checked on a fresh local Postgres):
   `misstop_test` (1 FAIL: "the old floor is gone"), `solve_sanity_test` (misfire and average
   checks), and `drill_lab_test` / `pb_lifecycle_test` print no PASS lines. They predate this run;
   they likely need updating for later migrations (mis-stop floors, BLD). Worth a look before the
   beta.
3. **More `console.error` call sites could use `logError()`** (`src/lib/errors/log-error.ts`), so
   they reach Sentry once it's on: start with `src/lib/timer/sync.ts` and the session store.
