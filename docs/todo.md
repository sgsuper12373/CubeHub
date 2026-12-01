# To-do (Claude's list)

Work Claude can pick up without the founder, and improvement ideas. Anything that needs the
founder (dashboards, accounts, decisions, hand checks) is in `founder-checklist.md`. What was
built, and when, is in `implementationlog.md`. Rewritten 2026-11-25, checked 2026-12-01; the earlier version, with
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
   and the scramble cron are live (2026-12-01).
2. **Smart cube and Stackmat support.** cubing.js has Bluetooth for GAN and other smart cubes.
   This is bigger work, and Chrome/Android only.
3. **Unused indexes:** revisit a month into the beta with the query in `database.md` → Indexes
   review. (The foreign-key indexes are live, 2026-12-01.)
4. **Challenge on the same scramble** from Compare: the first slice of Compete (founder,
   2026-10-15: later).
5. **WCA ID verification** (WCA OAuth). Until then, IDs show only to their owner.

## Found during the 2026-11-29 run

1. **The private-club e2e flow flaked once** (2026-12-01: owner got a 404 reloading
   `/clubs/<slug>/manage`). Looked into 2026-12-01, not reproduced in 4 more runs (one alone, three
   in parallel). What's known: the page 404s only when `getClubBySlug` returns no row; clubs are
   readable by everyone (`clubs_read using (true)`); server `console.error` lines do reach the
   e2e log, and there was no "club query failed", so the row was really gone. No other spec deletes
   clubs. No code change until it happens again; if it does, check `clubs` on live for the club.
2. ~~**Four SQL tests don't pass on `main`**~~: *fixed on `fix/sql-tests` (2026-12-01). One real
   finding: `bld_memo` recreated the dropped `misfire_limit_ms`; a new migration drops it again
   (file only). `drill_lab` and `pb_lifecycle` only SKIP on an empty database.*
3. ~~**More `console.error` call sites could use `logError()`**~~: *done for the 26 client-side
   ones on `feat/log-errors` (2026-12-01); server-side ones stay, since `logError` only sends
   from the browser.*
