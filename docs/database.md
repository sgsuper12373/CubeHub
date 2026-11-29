# Database

Postgres via Supabase. **The live Supabase project is the authoritative schema.** Earlier design documents proposed a different, simpler schema; where they disagree, live wins.

Verified against the live project on 2026-07-18 via the read-only Supabase MCP (tables, columns, enums, policies, function bodies, triggers, indexes). The baseline migration in `supabase/migrations/` was generated from the same introspection.

## Design rules

These hold regardless of the details below and are the parts worth internalising.

**RLS is enabled on every table in `public`, and an event trigger enforces it.** The `ensure_rls` event trigger runs `rls_auto_enable()` on `CREATE TABLE` (also `CREATE TABLE AS` / `SELECT INTO`) and enables RLS, so a new table is secure-by-default — and invisible until you write a policy. If a new table "returns nothing", that's why.

**Penalties are computed in the database, never in application code.** `solves.effective_time_ms` is a generated column: `NULL` for DNF, `time_ms + 2000` for +2, else `time_ms`. Always read it; never re-derive +2/DNF in TypeScript or the two will disagree.

**Some tables are readable but not client-writable.** `profiles`, `personal_bests`, `elo_ratings`, `elo_history`, `matches`, `match_games`, `user_achievements`, `subscriptions` and `notifications` have no INSERT policy — they're written by triggers or by server-side code holding the service-role key. `profiles` rows in particular are created only by the `handle_new_user()` signup trigger, which is why signup works without any client insert.

**`(SELECT auth.uid())`, not bare `auth.uid()`, in policies.** The subquery form is cached once per statement instead of re-evaluated per row. Every existing policy uses it; match that.

**Generated columns are used deliberately** — `solves.effective_time_ms`, `algorithms.move_count`, `elo_history.delta`. Don't shadow them with application-side calculations.

## Tables by domain

| Domain | Tables |
|---|---|
| Identity | `profiles`, `user_settings`, `user_follows`, `subscriptions` |
| Timer | `sessions`, `solves`, `personal_bests` |
| Learn | `algorithm_cases`, `algorithms`, `tutorial_series`, `tutorial_steps`, `user_algorithm_bookmarks`, `user_tutorial_progress`, `drill_attempts`, `drill_state` |
| Compete | `matches`, `match_games`, `elo_ratings`, `elo_history` |
| Social | `user_blocks`, `profile_reports`, `social_rate_events`, `notifications`; `clubs`, `club_members`, `club_join_requests`, `club_bans`, `club_invites`, `club_posts`, `club_post_reactions`, `club_post_comments`, `club_reports` (clubs v1, `20261020000100_clubs.sql`) |
| Commerce | `products` |
| Meta | `achievements`, `user_achievements` |

Views: `v_session_solves`, `v_user_puzzle_summary`, `v_drill_variant_stats` — all `security_invoker='on'`, so they respect the caller's RLS rather than the definer's. Keep new views that way unless you specifically need to bypass RLS.

**A view over `solves` must filter `deleted_at`.** `v_user_puzzle_summary` did not, so soft-deleted solves kept inflating `total_solves` and could hold `best_single_ms` at a time the user had thrown away. Fixed in `20260726000000_average_pbs.sql`; `v_session_solves` is worth checking before anything reads it.

### Enum types

| Type | Values |
|---|---|
| `puzzle_type` | `333` `222` `444` `555` `666` `777` `mega` `pyra` `sq1` `clock` `skewb` `333bf` `333oh` `444bf` `555bf` `333mbf` |
| `penalty_type` | `none` `plus2` `dnf` |
| `scramble_type` | `random_state` `random_moves` `custom` `imported` |
| `inspection_type` | `text` | `"wca_15s"`, `"none"`, `"custom"` (default: `"wca_15s"`) |
| `custom_inspection_secs` | `smallint` | 8 (default: `null`) |
| `hide_time_while_solving` | `boolean` | default: `false` |
| `show_scramble_preview` | `boolean` | default: `true` |
| `timer_trigger` | `text` | `"spacebar"`, `"stackmat"`, `"touch"` (default: `"spacebar"`) |
| `timer_font_size` | `smallint` | default: `100` (represents scaling percentage) |
| `created_at` | `timestamptz` | default: `now()` |
| `difficulty_level` | `beginner` `intermediate` `advanced` `expert` |
| `match_format` | `bo1` `bo3` `bo5` |
| `match_outcome` | `win` `loss` `draw` `abandoned` |
| `match_status` | `pending` `in_progress` `completed` `cancelled` |
| `club_role` | `member` `moderator` `admin` `owner` |
| `notification_type` | `match_invite` `match_result` `club_invite` `club_request` `achievement_unlocked` `pb_broken` `follow` `system` |
| `sub_status` | `active` `trialing` `past_due` `canceled` `expired` |

`access_tier` is **designed but not yet created** — see `access-control.md`.

## RLS patterns

Three shapes, used consistently. New policies should fit one of them.

**1. Owner-scoped.** `FOR ALL` with both `USING` and `WITH CHECK` on `(SELECT auth.uid()) = user_id`. Used by `solves`, `sessions`, `user_settings`, `user_algorithm_bookmarks`, `user_tutorial_progress`, `club_join_requests`. `notifications` and `user_follows` are the deliberate near-misses: owner-scoped per-command policies with no INSERT for `notifications` (rows are created server-side), and follower-scoped INSERT/DELETE with public SELECT for `user_follows`.

**2. Public read behind a flag.** `USING (is_active)` on `products`, `USING (is_approved)` on `algorithms`, `USING (is_published)` on `tutorial_series` and `tutorial_steps`. `profiles`, `achievements`, `user_achievements`, `personal_bests`, `elo_ratings`, `elo_history`, `algorithm_cases` and `user_follows` are `USING (true)`.

This is the pattern the access tiers extend — the flag check gains an `AND can_access(...)`.

**3. Participation-scoped.** `EXISTS` against a join. `matches` on `player1_id`/`player2_id`; `match_games` via the parent match; `clubs` on `is_public OR EXISTS(member)`; club updates restricted to admin/owner. Clubs also allow client INSERT (`created_by` must be the caller) and self-service join/leave on `club_members`.

## Functions and triggers

| Function | Fires | Does |
|---|---|---|
| `handle_new_user()` | `AFTER INSERT ON auth.users` | Creates the `profiles` row (username `user_<12 hex>`, display name from OAuth `full_name`/`name` falling back to the email local-part, avatar from OAuth metadata) **and** the `user_settings` row. `SECURITY DEFINER`, `search_path = ''`. |
| `maintain_single_pb()` | `AFTER INSERT ON solves` | Upserts the `single` personal best when the new solve beats it. Skips DNFs. |
| `recompute_single_pb(user, puzzle)` | delete / update triggers | Authoritative single PB from the surviving solves; deletes the row when none remain. |
| `best_average_of_n(user, puzzle, n)` | `recompute_average_pbs` | Best AoN and the solve that completed it. Four window aggregates over `rows between n-1 preceding`, partitioned **by session**. |
| `recompute_average_pbs(user, puzzle)` | delete / update triggers | Authoritative `ao5`/`ao12`/`ao50`/`ao100`; deletes a row when no full window survives. |
| `recompute_all_pbs(user, puzzle)` | delete / update triggers | Single + averages. What the healing paths call. |
| `ratchet_average_pbs_for_solve(solve)` | `AFTER INSERT` (≤ 20 rows) | Insert fast path — only the windows *ending at* the new solve can set a PB, so it reads ~100 rows. |
| `maintain_average_pbs_on_insert()` | `AFTER INSERT ON solves`, statement-level | Ratchets each new solve, or falls back to one authoritative recompute past 20 rows — a bulk import can arrive out of chronological order, which the ratchet does not cover. |
| `set_updated_at()` | `BEFORE UPDATE`, 9 tables | Timestamp maintenance on `profiles`, `user_settings`, `subscriptions`, `sessions`, `solves`, `personal_bests`, `tutorial_series`, `tutorial_steps`, `clubs`. |
| `update_club_member_count()` | `AFTER INSERT/DELETE ON club_members` | Maintains the denormalised counter. |
| `is_premium(profiles)` | — | `premium_until IS NOT NULL AND premium_until > now()`. The entitlement source of truth. |
| `rls_auto_enable()` | `ensure_rls` event trigger on `CREATE TABLE` | Enables RLS on new `public` tables. |
| `recompute_drill_state(user, algorithm)` | statement-level triggers on `drill_attempts` insert / update / delete | Replays that algorithm's attempts in order and writes `drill_state` (counts, SM-2-style ease, interval, `next_review_at`). Authoritative, so penalty edits and deletes heal it. |

## Which solves count

A solve counts for records unless `solves.excluded` is true. Nothing else decides: there is no
time floor (`20261021000000_misstops.sql` removed the fixed misfire floor of
`20261019000000_solve_sanity.sql`). `solve_counts(puzzle, time_ms, excluded)` is `not
excluded`; every PB, average, PB timeline, level, achievement, feed and suggestion function
goes through it, and keeps the two unused parameters so the callers didn't change.

| Column | Meaning |
|---|---|
| `excluded` | Left out of records. Stays in the session list. |
| `excluded_reason` | `auto_misstop` (the app flagged it on save) or `user` (left out by hand); null when it counts. A `BEFORE INSERT OR UPDATE` trigger, `normalize_solve_exclusion()`, clears it when the solve counts and sets `user` when a client leaves one out without a reason. |
| `misstop_confirmed` | The cuber marked a flagged solve as real; nothing flags it again. |

The app flags on save (`src/lib/timer/misfire.ts`); the database does not flag inserts.
`misstop_limit_ms(puzzle)` holds the implausible limits for the backfill.

| Function | Fires | Does |
|---|---|---|
| `recompute_achievements_for(user)` | the trigger below, the backfill | Drops badges no longer met, re-dates the rest by when they were first met, awards new ones. |
| `recompute_achievements_on_exclusion()` | `AFTER UPDATE ON solves`, statement-level | For cubers whose `excluded` changed. PBs already heal through `recompute_pb_on_solve_update()`, so both follow `excluded` in both directions. |
| `backfill_misstops()` | once in the migration; re-runnable by hand (service role) | Walks each cuber's live solves per puzzle oldest first and applies both mis-stop rules using only earlier solves, skipping excluded, confirmed and DNF solves. Flags matches `auto_misstop`, then recomputes every PB and badge. Returns how many it flagged. |

Tests: `supabase/tests/misstop_test.sql`.

## Indexing

Notable choices worth preserving: a partial index on `solves(puzzle_type, effective_time_ms) WHERE penalty <> 'dnf'` for leaderboards; a partial index on unread notifications; a GIN trigram index on `algorithms.moves` for algorithm search; partial index on `matches` restricted to open statuses.

Three partial/expression **unique** indexes encode invariants: `uq_profiles_username_lower` (usernames unique case-insensitively), `uq_one_active_session` (one active session per user + puzzle), `uq_one_main_alg_per_case` (one `is_main` algorithm per case).

## Drill Lab

Added in `20260930000000_drill_lab.sql`, tested by `supabase/tests/drill_lab_test.sql`.

**The grain is `(user_id, algorithm_id)`, never `case_id`.** The Drill Lab compares *variants* of one case ("you are 0.28s faster with the alternative"), which is impossible once attempts are rolled up to the case. The case is one join away through `algorithms`.

| Object | What it is |
|---|---|
| `drill_attempts` | One row per timed rep. `time_ms` is execution only; `recognition_ms` is filled only in recognition mode. `effective_time_ms` and `succeeded` (`penalty <> 'dnf'`) are **generated**. `source` is `drill` or `detected_in_solve`. Owner-scoped `FOR ALL` policy. |
| `drill_state` | Spaced-repetition state per `(user, algorithm)`: attempt/success counts, `ease`, `interval_days`, `next_review_at`. **Trigger-written only**: an owner `SELECT` policy and no write policies, like `personal_bests`. |
| `v_drill_variant_stats` | Per `(user, algorithm)` with `case_id`: attempts, successes, `median_ms` and `median_recognition_ms` (`percentile_cont`, DNFs excluded), plus the state's `ease` / `next_review_at`. What the app reads. |

Scheduling (SM-2, adapted for drilling): a DNF is a lapse (ease −0.2, floor 1.3; due again in 10 minutes). A success only advances the schedule when it lands at or after `next_review_at`, because a drill sitting is many reps and each one counting as a review would push the next one months out. Review quality is 5 when faster than the median of earlier successes, else 4.

## Social

Added in `20261018000000_social_enums.sql` + `20261018000100_social.sql`, tested by
`supabase/tests/social_test.sql`.

**`profile_visible(p_user)` is the one privacy rule**: not blocked either way, and (public,
or you, or you have an *accepted* follow). Stats, PB timeline, achievements, setups and
`personal_bests` all read through it, so an approved follower sees a private profile with no
per-feature code. `profiles_read` hides a profile row only between blocked users.

| Object | What it is |
|---|---|
| `user_follows` | `(follower_id, following_id)` + `status` (`pending` / `accepted`) + `responded_at`. A BEFORE INSERT trigger rejects blocked pairs, applies the follow rate limit, and **forces** the status (pending when the target is private). Only the followed side may update, only `pending → accepted`, and clients hold `UPDATE` on `status` alone. Either side may delete (unfollow, cancel, decline, remove follower). Readable when you're on either side, or when accepted and either end is visible to you. |
| `user_blocks` | `(blocker_id, blocked_id)`, owner-only. AFTER INSERT deletes follows both ways and the notifications between the pair. |
| `profile_reports` | Insert-only for users (own `reporter_id`, status `open`); `is_admin()` reads and updates. 10 per reporter per day. |
| `social_rate_events` | `(user_id, kind, created_at)`, written only by the follow and report triggers; no policies at all. Counting here, not live follows, is what stops unfollow-and-refollow from resetting the limit (50 follows per hour). |
| `notifications` | Now written by triggers on `user_follows`: `follow`, `follow_request`, `follow_accepted`, with `data.actor_id`. One per actor and kind (re-following replaces it); accepting or cancelling a request removes it. Owner reads, marks read, deletes. |

RPCs (SECURITY DEFINER, `search_path ''`): `get_follow_summary(user)` (counts + your
relationship; null if they blocked you), `get_friends_leaderboard(puzzle, category)`,
`get_friends_recent_pbs(days)`, `search_profiles(query)`, `suggest_profiles()`,
`get_my_blocks()`, and `is_blocked_between(a, b)` (used by policies).

## Known gaps

Things the schema does not yet support, each blocking specific roadmap work.

**`mean3` personal bests are not maintained.** `single`, `ao5`, `ao12`, `ao50` and `ao100` are all written as of `20260726000000_average_pbs.sql`. `mean3` is the remaining category the constraint permits and nothing writes — it is a big-cube and blindfolded convention, so it is unused until those puzzles exist.

~~**No spaced-repetition storage.**~~ Closed by `20260930000000_drill_lab.sql`. See **Drill Lab** above.

**No `access_tier`, no `algorithm_subsets`.** The whole tiered-content model in `access-control.md` is unbuilt, and `algorithm_cases.subset` is unconstrained free text. *Blocks paid content.*

**No `profiles.state`.** *Blocks state-level leaderboards in Phase 5.*

**`products` is minimal.** No magnetic flag, skill level, community score, release year, tags, or per-retailer URLs; no `sponsors` table at all. *Blocks Phase 4.*

**Migration history starts at the baseline.** `supabase/migrations/20260718000000_baseline.sql` is a `public`-only baseline generated from live on 2026-07-18; the historical dump (which mixed in `auth`/`storage`/`realtime` system schemas) is superseded and should not be replayed. Every migration up to `20261016000000` was applied by hand, then recorded with `supabase migration repair --status applied` on 2026-10-14 when the CLI was linked; `supabase db push` now reports the live database up to date. Note the Supabase MCP is configured read-only — future migrations (including the access-tier work, which changes policies deciding who reads paid content) are applied deliberately via the dashboard SQL editor or the CLI, not through an agent.

**Undocumented surface.** `clubs`, `club_members`, `club_join_requests`, `subscriptions`, `match_games` and `elo_history` exist in the database but appear in no product plan (`user_follows` and `notifications` are now in use: see **Social**; clubs are on the roadmap's "Social, later"). Either they're intended and unplanned, or they're speculative and should be dropped.

## Indexes review (2026-11-29)

**Foreign keys:** `20261129000300_fk_indexes.sql` adds an index for each of the 25 single-column
foreign keys that had none (the catalogue of a fully migrated local database; the live advisor
counted 16, since it skips empty tables). Plain `create index`, because Supabase runs migrations in
a transaction; for a big table later, use `create index concurrently` by hand. Measured on 200k
synthetic `drill_attempts` rows: a lookup by `algorithm_id` went from a sequential scan (13.5 ms) to
an index scan (0.5 ms). Deleting a profile, solve or algorithm now finds its children by index too.

**Unused indexes: kept, all of them.** The advisor flags an index as unused when
`pg_stat_user_indexes.idx_scan = 0`. Before the beta that mostly means "no traffic yet": the Compete
tables (`matches`, `elo_*`, `match_games`) and `subscriptions` have no rows, and the leaderboard
indexes (`idx_pbs_leaderboard`, `idx_solves_leaderboard`, `daily_results_rank`) only get used once
there are enough rows for the planner to prefer them. Revisit a month into the beta, in the SQL
editor:

```sql
select relname as table, indexrelname as index, idx_scan, pg_size_pretty(pg_relation_size(indexrelid)) as size
from pg_stat_user_indexes
where schemaname = 'public' and idx_scan = 0
order by pg_relation_size(indexrelid) desc;
```

Drop one only if it's still at 0 scans with real traffic, isn't the only index backing a foreign
key or a unique rule, and its table isn't one of the not-yet-built Compete or Shop tables.
