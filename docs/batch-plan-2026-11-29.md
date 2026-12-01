# Next batch: plan and questions (2026-11-29)

**How to use this file:** answer the questions in **Part 1** by putting an `x` in the
boxes (`[x]`) or writing on the `Answer:` lines. Anything you leave blank gets the
**(default)** option. Then tell Claude "answers are in". Claude reads this file, follows **Part 2**
for the workstreams you picked, and writes `docs/run-report-<date>.md` at the end.

> **Status (2026-12-01): done.** The run finished 2026-11-29; the outcome is in
> `docs/run-report-2026-11-29.md` and what is left for the founder is in `docs/founder-checklist.md`.
>
> **Original status (2026-11-29):** pre-filled with recommended answers, aimed at the **1 Jan 2027 beta**.
> The batch covers what the beta needs. The large features (W7–W11) have answers recorded but are
> **not ticked**, so they wait for a run after the beta. Items marked **⚠ NEEDS YOU** can only be
> answered by Sumit. If they stay blank, Claude follows the fallback written next to them.

Unless you say otherwise in Q0, the usual unattended rules apply:
- Feature branches only. No push to `main`, no merge, no deploy.
- The live database and all dashboards are left alone. Migrations are files only, and SQL tests run
  on a throwaway local Postgres.
- One commit per step. `npm run validate && npm run check:colors` runs before every commit, and
  `npm run test:e2e:prod` runs in a throwaway worktree at the end of each branch.
- Judgement calls go in `docs/decisions.md`, and each step is logged in `implementationlog.md`.
- **(new) Migrations across branches:** every migration file gets a unique timestamp prefix, and
  each branch's migrations must apply cleanly on top of `main` alone *and* together with the other
  branches in the run (Claude checks the combined set on local Postgres at the end). The
  founder checklist gives one apply order for the whole run.
- **(new) Shared docs:** to keep merge conflicts small, each branch only *appends* its own dated
  section to `decisions.md`, `implementationlog.md` and `founder-checklist.md`, and never rewrites
  existing lines. The run report gives the recommended merge order.
- **(new) Timebox:** if a single step is still failing after 3 fix attempts, Claude reverts that
  step, records why in the run report, and moves on to the next step.

---

# Part 1: Questions

## Q0. Run rules

- Can Claude push the feature branches to GitHub (not `main`)?
  - [x] Yes **(default)**
  - [ ] No, local only
- How many workstreams should one run cover, at most?
  - [x] All the ones I tick below, in the order of Part 2 **(default)** (but use the order given in Q1)
  - [ ] Only the first ___ I tick
- Should Claude stop and wait when it hits a question this file doesn't answer?
  - [x] No: make the call, record it in `decisions.md`, and keep going **(default)**
  - [ ] Yes: skip that step and do the next one
- Other rules or limits:
  Answer: Beta target is 1 Jan 2027, so prefer finishing fewer workstreams well over starting many.
  No new runtime dependencies except Sentry (W1); anything else gets recorded in `decisions.md` as a proposal
  and isn't installed.

## Q1. Which workstreams? (tick any)

| ✓ | ID | Workstream | Size | Needs you before it starts? |
|---|----|-----------|------|---------------------------|
| [x] | W1 | **Beta readiness:** admin report queue, feedback button, error tracking hook, legal pages, community links | M | Q2 answers (links ⚠) |
| [x] | W2 | **Themed sticker colours** in the 3D/2D cube players (last theme item in `todo.md`) | S | No |
| [x] | W3 | **Daily scramble, round 2:** share image, Friends tab, automatic scramble loader (more events deferred) | M | Q4 |
| [x] | W4 | **Theme saved to the account** (`user_settings.theme` migration) | S | No |
| [x] | W5 | **Cubby, round 2:** inspection coach, first-visit questions, Stats/Profile/Settings tours | M | Q6 (art ⚠) |
| [x] | W6 | **Database tidy-up:** indexes for the 16 unindexed foreign keys; review of the 21 unused indexes | S | No |
| [ ] | W7 | **Compete, slice 1:** challenge a friend on the same scramble (async, from Compare) | L | Q8 (after beta) |
| [ ] | W8 | **Arena bots:** practise against bots of set skill levels (offline, no ELO yet) | L | Q9 (after beta) |
| [ ] | W9 | **Shop v0:** curated cube catalogue in INR, affiliate links, recommendations from your stats | L | Q10 (content needed) |
| [ ] | W10 | **WCA ID verification** (WCA OAuth) | M | Q11 (WCA app keys) |
| [ ] | W11 | **Smart cube (Bluetooth, GAN etc.)** in the timer and Playground | L | Q12 (a cube to test with) |
| [x] | W12 | **Test and repo hygiene:** fix the clubs e2e post-limit failure, delete old merged branches | S | Q13 |

Order to run them in (e.g. `W2, W6, W1, W3`), or leave blank for the order in the table:
Answer: **W12, W3, W1, W6, W4, W2, W5**
- W12 goes first because the clubs e2e failure would otherwise make `test:e2e:prod` fail on every
  branch after it.
- W3 comes early because the daily scrambles run out on **2027-01-23**, and the loader closes that gap.
- W1 is the core of the beta. W6 and W4 are small. W2 and W5 are polish, so they're the ones to drop if
  time runs out.

## Q2. Beta readiness (W1)

- **Admin report queue** at `/master-access/reports` (unlinked, like the case editor). It lists
  `profile_reports` and club reports, and has dismiss / hide content / ban actions.
  - [x] Build it **(default)**
  - [ ] Skip it; I'll keep using the Supabase dashboard
- Actions it should have (tick all):
  - [x] Dismiss **(default)**
  - [x] Hide the post or comment **(default)**
  - [x] Make the profile private
  - [x] Ban the user from a club
  - [ ] Suspend the account (needs a migration and RLS changes; bigger). Left out for now; with 10–15
        known testers, a direct message works better.
- **Feedback button** (beta testers send a note, with the page URL and device info attached):
  - [x] A small "Feedback" item in the sidebar and More sheet → a form → a `feedback` table
        (migration file) **(default)**
  - [ ] A link to a Google Form (give the URL): ______
  - [ ] Not now
- **Error tracking:**
  - [x] Sentry free tier. Claude wires it up behind `NEXT_PUBLIC_SENTRY_DSN`, so it's off until
        you add the key. During a beta, errors from testers' phones are the most useful thing to see, and
        Vercel logs don't capture client errors. Sentry is loaded lazily, so it adds nothing to the
        first-load JS budget.
  - [ ] Keep Vercel logs only; Claude adds a small `logError()` helper so it's easy to switch
        later **(default)**. (The `logError()` helper is built either way.)
- **Legal pages:** have `/privacy` and `/terms` been reviewed?
  - [x] Not yet; leave them `noindex` **(default)**. Reviewing them goes on the Part 3 list before 1 Jan.
  - [ ] Yes; drop `noindex` and add them to the sitemap
- **Community links** for `src/content/community.ts`: **⚠ NEEDS YOU.** If these stay blank, Claude
  leaves each one out (step 1 already hides empty links).
  - Instagram URL: ______
  - YouTube URL: ______ (the CuberHub/CubeHub channel)
  - Contribute link: ______ (suggestion: the GitHub repo's issues page, if the repo is public)
  - Discord URL (blank = leave it out): ______
  - Is the "built by a student at IIT Palakkad…" wording OK? [x] Yes [ ] Change it to: ______
- **Beta invite flow:** how will the 10–15 testers get in?
  - [x] Normal sign-up, and I'll send them the link **(default)**
  - [ ] Invite codes (Claude builds a gate and an `invites` table)
  - [ ] Email the waitlist (needs SMTP from your checklist first)

## Q3. Themed sticker colours (W2)

- Should the cube sticker colours follow the theme (Slate, Paper)?
  - [x] Yes, keep standard colour scheme hues but tuned per theme for contrast **(default)**
  - [ ] Yes, and let users pick a custom colour scheme too (e.g. yellow top), saved in settings
        (left for the later customisation round, so it's designed together with fonts and backgrounds)
  - [ ] No, drop the item
- If custom schemes: which presets? [ ] Western/standard [ ] Japanese [ ] Custom picker per face (n/a)

## Q4. Daily scramble, round 2 (W3)

- Tick the parts you want:
  - [x] **Share image** (a PNG card with your time, rank, streak, and the CuberHub mark)
        **(default on)**
  - [x] **Friends tab** on `/home/daily` (only people you follow) **(default on)**
  - [ ] **2x2 daily** (after the beta; with only 10–15 testers, one leaderboard is lively enough)
  - [ ] **OH daily** (same)
  - [x] **Automatic scramble loader**
- Scramble loader method (only if ticked):
  - [x] Vercel Cron calling a protected route with a server key **(default)**
  - [ ] Supabase `pg_cron` (scrambles generated in SQL can't be WCA random-state, so this would
        load from a stored batch instead)
  - [ ] Keep it manual; Claude adds a reminder to the founder checklist
- Should daily results stay one attempt only (first result counts)?
  - [x] Yes **(default)**
  - [ ] Allow a "best of 3" mode

## Q5. Theme on the account (W4)

- [x] Save it to the account and sync across devices, with the cookie as the fast path
      **(default)**
- [ ] Not wanted

## Q6. Cubby, round 2 (W5)

- Is the v0 art good enough for the beta? **⚠ NEEDS YOU.** The Framer Motion Cubby is already live
  on cuberhub.me, so if the beta uses it as is, tick the first box. Fallback if blank: the default
  (behaviour only, no art changes).
  - [ ] Yes; turn the flag on in production when I'm ready (Claude won't touch Vercel)
  - [ ] No; Cubby waits for final art. Claude only builds behaviour and no new art **(default)**
  - [ ] I'll send the final art; the files are at: ______
- Tick the parts you want:
  - [x] **Inspection coach** (a hint during inspection: "look for the cross", a reminder at 8 s and
        12 s). The setting is already stored. **Off by default** for new users, so it never
        surprises anyone mid-solve.
  - [x] **First-visit questions** (level, main event, method), used to set Home cards and Learn
        suggestions
  - [x] **More tours:** Stats, Profile, Settings (Clubs waits until clubs are out of testing)
- The first-visit questions should be:
  - [x] Optional, a card on Home **(default)**
  - [ ] Asked once, right after sign-up
- Cubby's tone. Anything to change? Answer: Keep it short and encouraging, and never sarcastic about
  slow times or DNFs. At most one line per bubble.

## Q7. Database tidy-up (W6)

- [x] Add the missing foreign key indexes; report the unused indexes and don't drop them
      **(default)**. On a pre-beta database, "unused" mostly means "no traffic yet", so it isn't a
      real signal.
- [ ] Add the indexes and drop the unused ones too
- (Either way, these are migration files only; you apply them.)

## Q8. Compete, slice 1: challenge on the same scramble (W7) (*answers kept for a run after the beta*)

How it works by default: from Compare (or a profile), "Challenge". Both players get the same
scramble set (Ao5 or a single), solve it in their own time within 24–48 h, and see the result on
a challenge page and in notifications. There's no real-time racing and no ELO yet.

- Format:
  - [ ] Ao5 **(default)**
  - [ ] Single
  - [x] Let the challenger pick (Ao5 preselected)
- Time to answer:
  - [ ] 24 h
  - [x] 48 h **(default)**
  - [ ] 7 days
- Who can be challenged?
  - [x] Only people who follow each other **(default)**
  - [ ] Anyone with a public profile
  - [ ] Club members too
- Can you see the other player's times before you solve?
  - [x] No, they're hidden until both have finished **(default)**
  - [ ] Yes
- Does Compete appear in the nav?
  - [x] Yes, as "Compete" with challenges only **(default)**
  - [ ] No, reachable only from Compare and profiles for now
- Events:
  - [x] 3x3 only **(default)**
  - [ ] 3x3 and 2x2
  - [ ] All timer events
- Anti-cheat for now:
  - [ ] Nothing beyond the mis-stop rules **(default)**
  - [x] Inspection forced on, typed times blocked. It costs little, and adding it later would
        change the rules after people have already played.

## Q9. Arena bots (W8) (*answers kept for a run after the beta*)

By default a bot is a simulated opponent whose times are drawn from a distribution around a target
average (e.g. "Bot 25 s", "Bot sub-15"), with a "solving" progress bar on the same scramble.

- Bot levels:
  - [ ] Fixed ladder: 60 s, 40 s, 30 s, 20 s, 15 s, 12 s, 9 s, 7 s **(default)**
  - [ ] Adaptive: the bot sits just under your current Ao12
  - [x] Both (the ladder for progression, plus a "rival" bot just under your Ao12, since most users sit between two rungs)
- Bot personalities (names, avatars, a line from Cubby)?
  - [x] Plain levels **(default)**
  - [ ] Named bots like chess.com (I'll give names, or Claude makes some up)
- Match format:
  - [x] First to 3 wins (best of 5) **(default)**
  - [ ] Ao5 head-to-head
- Save bot results?
  - [x] Yes, as a separate history, not mixed into your PBs **(default)**
  - [ ] No, play only
- Should bots get a provisional rating now (an ELO-ready table, not shown yet)?
  - [x] No, later **(default)**
  - [ ] Yes

## Q10. Shop v0 (W9) (*not in this run*)

The Shop needs content Claude doesn't have. Tick what you can give, or Claude builds the structure
with clearly marked placeholder data.

- Retailers to list (Indian): Answer: **⚠ NEEDS YOU** (e.g. Cubelelo, …)
- Do you have affiliate accounts or links yet?
  - [x] No; plain links, with affiliate support built in for later **(default)**
  - [ ] Yes, details: ______
- Catalogue source:
  - [x] A hand-kept JSON/TS file in the repo **(default)**
  - [ ] A `products` table and an admin editor at `/master-access/shop`
- Prices:
  - [x] Typed by hand with a "last checked" date **(default)**
  - [ ] Scraped (not recommended: fragile, and may break retailer terms)
- Recommendations based on:
  - [x] Budget + event + your Ao12 bracket, with simple rules **(default)**
  - [ ] Plus AI (Claude API) for a written explanation; costs money per call
- Puzzles in v0: [x] 3x3 **(default)** [x] 2x2 [ ] 4x4 [ ] Pyraminx [ ] Skewb [ ] Megaminx
- Shop in the nav when built?
  - [x] No, behind a flag until real data is in **(default)**
  - [ ] Yes

## Q11. WCA ID verification (W10) (*not in this run*)

- Have you registered a WCA OAuth application?
  - [x] No; Claude builds it behind env vars, off until the keys exist **(default)**
  - [ ] Yes: put the keys in `.env.local` as `WCA_CLIENT_ID` / `WCA_CLIENT_SECRET` (don't paste
        them here)
- After verification, show official PBs from the WCA API on profiles?
  - [x] Yes **(default)**
  - [ ] Just a verified badge

## Q12. Smart cube (W11) (*not in this run*)

- Which cube do you have to test with? Answer: none yet
- Without a cube, Claude can only build it against a simulated device.
  - [x] Skip until I have a cube **(default)**
  - [ ] Build it anyway with a simulator; I'll test later

## Q13. Test and repo hygiene (W12)

- Clubs e2e post-limit failure:
  - [x] The test deletes its own posts afterwards, so the daily count doesn't build up
        **(default)**
  - [ ] Use a separate test club or account with a higher limit (needs a live DB change: you)
  - [ ] Leave it
- Old local branches that are already merged into `main` (`feat/app-shell`, `feat/home`,
  `feat/landing*`, `feat/next-batch`, `feat/cubby`, `feat/bld-mode`, `chore/*`,
  `feat/playground-swipe`, …):
  - [x] Delete the local ones that are fully merged; leave remote branches **(default)**
  - [ ] Delete local and remote merged branches
  - [ ] Leave all
- `auto-run-1110` and `experiment/liquid-glass`: [x] Keep [ ] Delete [ ] Merge ___
  (kept because their content isn't known to be safe to lose. Claude lists in the report what each
  has that `main` doesn't, so you can decide later.)
- Old press files `public/brand/cubehub-lockup-*`: [x] Keep **(default)** [ ] Delete

## Q14. Anything else

Bugs you've noticed, ideas, or things to leave alone:
Answer: Leave the timer page's behaviour alone (it's frozen); only theme and Cubby hooks may
touch it. Add a short **beta go/no-go** list to the run report (see End of the run).

---

# Part 2: The plan

Each workstream gets its own branch from `main`. The steps are commits. **Tests** lists what is
added or run on top of the standard checks.

## W1. Beta readiness (`feat/beta-ready`)

1. **Community content:** fill `src/content/community.ts` from Q2 and hide empty links.
   *Tests:* unit test that empty links don't render; landing e2e still passes.
2. **Legal pages:** only if Q2 says reviewed. Drop `noindex` and add the pages to the sitemap.
   *Tests:* sitemap unit test includes `/privacy` and `/terms`; robots meta check.
3. **Error helper:** `src/lib/log-error.ts`, used by the error boundaries and server actions. Sentry
   is wired behind `NEXT_PUBLIC_SENTRY_DSN` if chosen, **loaded with a dynamic import** so it's not
   in the first-load bundle; PII scrubbing on (no emails or solve data in events); sample rate set
   in one config.
   *Tests:* unit test that the helper calls Sentry only when the DSN is set; `check:chunks` shows
   no first-load growth (the before/after numbers go in the report).
4. **Feedback:** migration file `feedback` (id, user_id null for guests, page, message, ua,
   created_at; insert-only RLS, no read for clients). The form is in the sidebar and More sheet.
   **Inserts go through a server action**, not straight from the client: it enforces 5 a day per
   user (or per hashed IP for guests, stored as `ip_hash`, never the raw IP) and a 2,000-character
   cap. Guests see the form only after a honeypot field check.
   *Tests:* SQL test (insert as anon and as a user, select denied); unit test for the rate-limit
   logic; unit test for the form; e2e for sending feedback from the More sheet on a phone viewport.
5. **Admin report queue:** `/master-access/reports`, with the admin check reused from the case
   editor, a list with filters (open/handled, type), the actions from Q2, and an audit
   `handled_by/handled_at` (migration file). If "hide post/comment" needs a `hidden_at` column on
   posts and comments, it goes in the same migration, and the feed and club queries filter it out.
   All actions run through server actions that re-check admin rights.
   *Tests:* SQL test that non-admins can't read or update reports and that hidden content doesn't
   show to other users; e2e as the admin test account, skipped when its env is missing; check that
   nothing links to it and that it's `noindex`.
6. **Beta invites:** only if Q2 picks codes. An `invites` table and a sign-up gate behind
   `NEXT_PUBLIC_INVITE_ONLY`. (Not picked; skipped.)
7. Docs: `founder-checklist.md` (apply the migrations, set the env vars, create the Sentry project),
   `decisions.md`.

## W2. Themed sticker colours (`feat/sticker-theme`)

1. Look at the cubing.js experimental stickering/colour API in the installed version; record the
   findings in `decisions.md`. If the installed version can't recolour stickers cleanly, stop after
   this step and report it; no forking cubing.js.
2. A `stickerPalette(theme)` in `src/lib/theme.ts`, applied to every `<twisty-player>` wrapper
   (Learn case viewer, alg player, Playground, timer preview) and the 2D facelet viewer.
3. Optional user scheme (Q3): not picked, so skipped. The palette function takes a scheme argument
   so a custom scheme can be added later.
4. Update `playground-swipe.spec.ts` to read the themed colours instead of cubing's defaults.
   *Tests:* unit tests for the palette per theme; in `check:colors`, **(a)** the cube body/outline
   vs. the page background ≥ 3:1, and **(b)** every pair of face colours easy to tell apart
   (ΔE2000 ≥ 20; white vs. yellow and red vs. orange are the pairs to watch). Checking each
   sticker against the page background is the wrong test: white stickers on Paper would always
   fail, and the stickers sit on the cube body, not on the page. Also e2e pixel checks in Slate and
   Paper, and a screenshot review of Learn, Playground and the timer in both themes.

## W3. Daily scramble, round 2 (`feat/daily-2`)

0. **Safety net first:** top up the stored scramble batch to at least 2027-03-31 using the existing
   `generate-daily-scrambles.mjs` (a migration/seed file only), so the 2027-01-23 cliff is gone even
   if the cron is never switched on.
1. **Share image:** `src/lib/timer/share-card.ts` draws to a canvas → PNG; Web Share API with the
   file on phones, download on desktop, and the text share as a fallback. Fonts are loaded before
   drawing (`document.fonts.ready`), so the card never renders in a fallback font.
   *Tests:* unit test of the layout data; e2e that the button produces a PNG blob; check by eye in
   both themes.
2. **Friends tab:** filter the leaderboard to the people you follow (RPC or view, migration file).
   *Tests:* SQL test that private profiles are respected, and blocked users too if a block table
   exists (if not, it's noted in the report); e2e with the two test accounts.
3. **2x2 / OH dailies:** not picked; skipped. (Later: an `event` column with default `333`, and the
   unique key becomes user + day + event.)
4. **Scramble loader:** per Q4. Vercel cron → `/api/cron/daily-scrambles`, protected by
   `CRON_SECRET`, tops up to 60 days ahead and is safe to run twice (it inserts only the missing
   days). Before relying on it, Claude checks that cubing.js random-state 3x3 scrambles can be
   generated in the Vercel Node runtime within the function time limit. If they can't, the route
   loads from a pre-generated batch file in the repo instead, and the report says so. A Hobby plan
   allows one run a day, which is enough. The `vercel.json` cron entry is a file only.
   *Tests:* unit test for the "how many days are missing" logic; route test that it returns 401
   without the secret; a test that running it twice inserts nothing the second time.
5. Docs: `home.md`, founder checklist (`CRON_SECRET`, migrations), and change the 2027-01-23
   reminder to "check the cron ran" once the loader is on.

## W4. Theme on the account (`feat/theme-sync`)

1. Migration file: `user_settings.theme text check (theme in ('slate','paper','system'))`.
2. On change, write the cookie and the account. On sign-in, the account wins and the cookie is
   updated. Guests keep the cookie only. Probe for the column, like `memo_ms`, so it works before
   the migration is applied. The server reads the cookie for the first paint, so there's no flash of
   the wrong theme; the account value only corrects it after sign-in.
   *Tests:* SQL test (own row only); unit test of the merge rule; e2e: change the theme, then sign in
   from a fresh context and the theme matches.

## W5. Cubby, round 2 (`feat/cubby-2`)

1. **Inspection coach:** hints during WCA inspection, with 8 s / 12 s callouts in Cubby's bubble,
   following the existing setting and quiet rules, and never covering the timer. It's off by
   default (Q6), and the hint must not be in the timer's tap/space target area, so it can't cause
   a false start.
   *Tests:* unit tests of the director (caps, quiet mode, off); e2e with the flag on: inspection
   shows the hint, a solve hides it, and tapping the hint doesn't start the timer.
2. **First-visit questions** (Q6): level, main event, method → stored in client settings and
   `user_settings` (migration file; **separate columns**, its own migration after W4's), and used
   by Home's card order and Learn's "what next".
   *Tests:* unit test of the mapping from answers to Home layout and Learn suggestion; e2e that you
   can answer, skip, and redo it from Settings.
3. **More tours:** Stats, Profile, Settings, each with `data-tour` markers (Clubs later, per Q6).
   *Tests:* add them to `cubby.spec.ts`; a check that every step's target exists on its page.
4. Art swap if you supply it (Q6): new parts behind the existing manifest; `/dev/cubby` review.
   All parts keep going through the mood interface (`setMood(...)`), so a Rive version can replace
   the Framer Motion one later without touching the pages.

## W6. Database tidy-up (`chore/db-indexes`)

1. Pull the advisor list (from the schema files, not the live DB) and write migration files for
   the 16 foreign keys, starting with `drill_attempts.algorithm_id`. Note: Supabase runs each
   migration in a transaction, where `create index concurrently` isn't allowed. So the files use
   plain `create index if not exists` (the tables are small before the beta), and the founder
   checklist mentions the `concurrently` variant for later, when tables are big.
2. Unused indexes: a table in `docs/database.md` with a keep/drop recommendation; drop only if Q7
   says so (it doesn't).
   *Tests:* migration runs clean on local Postgres from scratch; EXPLAIN on the main queries before
   and after (on seeded data), in the report.

## W7. Compete, slice 1: challenges (`feat/challenges`): *not in this run*

1. Plan doc `docs/compete-plan.md` from the Q8 answers.
2. Migration file: `challenges` (challenger, opponent, event, format, scramble set, status,
   expires_at) and `challenge_results`, with RLS: only the two players read; times hidden until
   both finish (a view or RPC does the hiding, not the client).
3. Create a challenge from Compare and profiles; notifications for "challenged", "answered" and
   "expired".
4. Challenge timer: reuses the timer with fixed scrambles; no event switch, no typed times
   (if Q8 says so).
5. Challenge page: side by side, the winner, a rematch button. A Compete page lists open, waiting and
   finished challenges; nav entry per Q8.
6. Expiry: lazy on read (no cron needed), or the W3 cron if it exists.
   *Tests:* SQL tests (a third person can't read it; times hidden until both finish; you can't
   answer twice; expiry); unit tests of the winner and Ao5 rules; e2e with the two test accounts:
   challenge → both solve → result → rematch; phone viewport pass.
7. Docs: `roadmap.md` (Compete started), `decisions.md`, founder checklist.

## W8. Arena bots (`feat/arena-bots`): *not in this run*

1. Plan doc section in `docs/compete-plan.md`.
2. Bot model: a seeded distribution around a target mean (log-normal, with a DNF rate per level),
   so a match can be replayed.
3. Match screen: same scramble, your timer, and the bot's progress bar and time revealed when you
   stop; first to 3.
4. Bot ladder page under Compete, with the levels from Q9 and your record against each.
5. Saving results: a `bot_matches` table (migration file), separate from solves and PBs.
   *Tests:* unit tests of the distribution (mean and spread within tolerance over 10k samples,
   determinism with a seed); unit tests of match scoring; e2e: play a full match against the 60 s
   bot, with the timer driven by key presses; SQL test (own rows only).

## W9. Shop v0 (`feat/shop-v0`, behind `NEXT_PUBLIC_SHOW_SHOP`): *not in this run*

1. Data model (Q10): file or table; products with puzzle, brand, model, price in INR, retailer
   links, magnets/maglev flags, level tags, "last checked" date.
2. Shop page: filters (puzzle, budget slider in ₹, level), product cards, retailer buttons with
   `rel="sponsored nofollow"` and UTM/affiliate params from one config.
3. "For you": rules from your Ao12 and main event (e.g. sub-30 → a mid-range magnetic 3x3), with a
   plain-language reason on each pick.
4. Product page with SEO metadata; the sitemap includes it only when the flag is on.
   *Tests:* unit tests of the recommendation rules for each bracket and budget; unit test that
   every product has a valid price and link; e2e of the filters and the budget slider on a phone;
   check that the flag off means no route, no nav link, nothing in the sitemap.

## W10. WCA ID verification (`feat/wca-oauth`): *not in this run*

1. OAuth flow behind `WCA_CLIENT_ID`: a "Verify with WCA" button in Edit profile → callback →
   store `wca_id` and `wca_verified_at` (migration file).
2. Verified badge; official PBs from the WCA public API, cached for a day.
3. IDs show publicly only when verified.
   *Tests:* unit tests of the callback with a mocked WCA response; SQL test that users can't set
   `wca_verified_at` themselves; e2e with the button hidden when the env is missing.

## W11. Smart cube (`feat/smart-cube`): *not in this run*

Only if Q12 gives a cube or allows the simulator.
1. A `SmartCube` interface over cubing.js `bluetooth`, plus a simulator that replays a move list.
2. Timer: connect, auto-start on the first move, auto-stop when solved, and moves saved with the
   solve (for later reconstruction).
3. Playground: the virtual cube mirrors the real one.
   *Tests:* unit tests with the simulator (start/stop, solved detection, reconnect); a feature
   check that the button is hidden on browsers without Web Bluetooth; by hand with the real cube.

## W12. Test and repo hygiene (`chore/hygiene`)

1. Clubs e2e: delete the test's own posts in `afterAll` (or per Q13). Cleanup also runs at the
   **start** of the spec, so posts left behind by a crashed earlier run don't count either.
   *Tests:* run the clubs spec 12 times in a row and stay under the limit.
2. Delete merged local branches per Q13 (`git branch -d` only, which refuses unmerged ones); list
   them in the report, together with what `auto-run-1110` and `experiment/liquid-glass` contain that
   `main` doesn't.
3. Old press files per Q13 (kept).

## End of the run

- `npm run test:e2e:prod` per branch, in a throwaway worktree.
- **(new)** All migration files from the run applied together, in the order given, on a fresh
  local Postgres, with every SQL test passing.
- `docs/run-report-<date>.md`: branches, commits, checks, judgement calls, what couldn't be
  done, and the **recommended merge order**.
- **(new) Beta go/no-go** section in the report: a short list of what still blocks inviting testers
  on 1 Jan (e.g. migrations not applied, env vars not set, legal pages not reviewed, SMTP), each
  marked *Claude done / needs Sumit*.
- `docs/founder-checklist.md`: the migrations to apply (in order, with their SQL tests), the env
  vars to set (`NEXT_PUBLIC_SENTRY_DSN`, `CRON_SECRET`), and the things to check by hand.
- `docs/verification-checklist.md`: a fresh checklist for the new features.
- `docs/roadmap.md` and `docs/todo.md` updated.

---

# Part 3: Things only you can do (these won't block the run)

These are copied from the founder checklist so they're in one place. Tick any you've done:

- [ ] Supabase email templates: "CubeHub" → "CuberHub"
- [ ] Custom SMTP (Resend or Brevo), with a higher email rate limit (**before the beta**: Supabase's
      built-in mailer allows only a few emails an hour, so sign-ups from 15 testers can get stuck)
- [ ] `app.cuberhub.me`: DNS, Vercel domain, `NEXT_PUBLIC_APP_URL`, Supabase redirect, Google OAuth
      origin
- [ ] Clean up test data (waitlist, daily_results, `#2nd User`)
- [ ] Hand checks on the live site (founder checklist section 3)
- [ ] Look at Cubby locally and decide about the art (Q6)
- [ ] Daily scrambles run out on **2027-01-23** (fixed by W3 step 0 once that migration is applied)
- [ ] **(new)** Fill in the community links in Q2 (Instagram, YouTube, Discord)
- [ ] **(new)** Read `/privacy` and `/terms` once before 1 Jan; then flip Q2 to "reviewed"
- [ ] **(new)** Create a free Sentry project and add `NEXT_PUBLIC_SENTRY_DSN` in Vercel
- [ ] **(new)** Add `CRON_SECRET` in Vercel after W3 is merged
- [ ] **(new)** Pick the 10–15 beta testers and send them the sign-up link