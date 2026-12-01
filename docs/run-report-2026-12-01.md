# Run report: the 2026-12-01 batch

Four items from `todo.md` and the roadmap, done while the founder ran the hand checks. Same rules
as the unattended runs: one branch per item, nothing pushed or merged into `main`, the live
database untouched (the new migration is a file), SQL tests on a throwaway local Postgres.

## Branches

| Branch | What | Migration (file only) |
| --- | --- | --- |
| `fix/sql-tests` | The four SQL tests that failed on `main`, and the bug one of them caught | `20261201000000_drop_misfire_limit.sql` |
| `feat/log-errors` | 26 browser-side `console.error` calls go through `logError()`, so they reach Sentry | — |
| `docs/roadmap-refresh` | Roadmap and to-do match what's live; club-flake notes; this report | — |
| **`integration/2026-12-01`** | All three merged, log conflicts resolved | the one above |

## What each item found

1. **SQL tests.** One real bug: `20261126000100_bld_memo.sql` recreated `misfire_limit_ms`, which
   `20261021000000_misstops.sql` had dropped. Nothing calls it, but it's live. The new migration
   drops it again. The rest were the tests, not the database:
   - `solve_sanity_test` described the old time floor (its header said so). It now inserts
     misfires the way the app saves them (left out, reason `auto_misstop`).
   - `bld_memo_test` checked the stray function's values; it now checks `misstop_limit_ms` and
     that the old floor is gone.
   - `drill_lab_test` and `pb_lifecycle_test` were never broken: they print a table, not notices,
     and SKIP on a database with no profiles.
   - Result: every one of the 22 SQL test files passes on a fresh database with all migrations
     and two users (misstop 22, solve_sanity 22, drill_lab 22, pb_lifecycle 8, bld_memo 7, …).
2. **Errors to Sentry.** Timer sync, the session store, timer, stats, drill, playground, clubs
   composer, admin case editor and the Cubby event bus. Server actions and DALs keep
   `console.error`: `logError` only sends from the browser.
3. **Club-page flake.** Not reproduced in 4 more runs. The evidence says the club row was really
   gone when the owner reloaded (no query error was logged, and every club row is readable).
   Nothing in the suite deletes another test's club. No code change; notes in `todo.md`.
4. **Roadmap.** "Where we are", "Social, later", the Beta paragraph and the deploy notes now
   match what's live.

## Checks

- Every commit: `npm run validate` (tsc, eslint, 875 unit tests) and `check:colors`.
- SQL: as above, on `supabase/postgres:15.8.1.060` in podman (container removed afterwards).
- E2E on `feat/log-errors` (`test:e2e:prod`, signed-in tests included): 124 passed, 15 skipped,
  2 failed: the Learn side panel and a Home card toggle, both timeouts under the full parallel
  run. Both specs pass alone (17/17). With the club flake earlier today, three different tests
  have timed out once under load, so the suite is getting tight on this machine's 8 workers.

## For the founder

1. Review and merge `integration/2026-12-01` into `main` (or the three branches in any order;
   they only conflict in `implementationlog.md`, keep both sides).
2. Apply the migration: `npx supabase db push --remote` (only `20261201000000` is pending), then
   run `supabase/tests/misstop_test.sql`: "the old floor is gone" should now PASS.
3. Push `main`, then `npm run check:chunks -- https://cuberhub.me`.
