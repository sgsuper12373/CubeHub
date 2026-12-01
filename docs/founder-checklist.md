# Founder checklist

Everything that needs you: dashboards, accounts, decisions, and checks only a person can do.
Rewritten 2026-12-01, in the order to do it: external dashboards first, then shipping, then
checks on the live site. In each section, open items come first and done items sit at the bottom.
Tick items as you go, and delete done items once they no longer help.
Work Claude can do without you is in `todo.md`.

**Where things stand (2026-12-01):** sections A and B are done: the 2026-11-29 run is
deployed, its migrations are applied and tested, and the e2e suite passes. Next: the hand checks in C.

---

## A. External dashboards (before the deploy)

### A1. Supabase dashboard

- [x] **Authentication → Emails:** change "CubeHub" to "CuberHub" in the confirm, reset and
      magic-link templates. *Blocks the beta.*
- [x] **Custom SMTP.** *Blocks the beta.* Supabase's built-in email allows only a few emails an
      hour, so a group signing up together hits "email rate limit exceeded".
  - [x] Pick a sender with a free tier (Resend or Brevo) and verify `cuberhub.me` as the sending
        domain (DNS records at the registrar). The same provider can later send the waitlist email.
  - [x] Authentication → Emails → SMTP Settings: host, port, user, password, and the sender
        "CuberHub".
  - [x] Authentication → Rate Limits: raise "emails sent per hour" (30–100).
- [x] **Project Settings → API:** copy the `service_role` key, for Vercel in A3.
- [x] Authentication → URL Configuration: Site URL and redirect URLs set to `https://cuberhub.me`.

### A2. Sentry (strongly advised)

- [x] Create a free Sentry project (platform "Browser JavaScript") and copy its DSN.

### A3. Vercel → Environment Variables (production)

- [x] `CRON_SECRET`: any random string, 16+ characters (the daily-scramble cron).
- [x] `SUPABASE_SERVICE_ROLE_KEY`: the key from A1. Vercel picks up the cron from `vercel.json` on
      the next deploy (Hobby allows one run a day).
- [x] `NEXT_PUBLIC_SENTRY_DSN`: the DSN from A2.
- [x] Leave `NEXT_PUBLIC_SHOW_CUBBY` unset until the Cubby decision in E.
- [x] `NEXT_PUBLIC_SITE_URL=https://cuberhub.me`, the `vercel.app` URL redirected, `/sitemap.xml`
      submitted in Google Search Console.

### A4. Second host, `app.cuberhub.me` (app shell step 9; can come after the beta launch)

- [x] Vercel: add `app.cuberhub.me` to the project. In DNS, add the CNAME Vercel shows.
- [x] Vercel: set `NEXT_PUBLIC_APP_URL=https://app.cuberhub.me`.
- [x] Supabase redirect URLs: add `https://app.cuberhub.me/**`.
- [x] Google OAuth: add `https://app.cuberhub.me` to the authorised origins.
- [x] On a deployment with both real domains, check the guest handoff: as a guest on
      `cuberhub.me`, time a solve, then open `cuberhub.me/timer`. You should land on
      `app.cuberhub.me/timer` with the solve still there. This can't be tested on localhost.
- [x] Run the split-host rows of the smoke test in `docs/architecture.md`.

## B. Ship (Claude runs these once you say go)

Live-database writes and pushes to `main` need your explicit yes. Apply the migrations before
the deploy: the feedback and report-queue code needs their tables.

- [ ] **Run 2026-12-01** (`docs/run-report-2026-12-01.md`): merge `integration/2026-12-01`, then
      `npx supabase db push --remote` (drops the stray `misfire_limit_ms`), run
      `supabase/tests/misstop_test.sql`, push `main`, `check:chunks`.
- [x] Dead-code clean-up deployed 2026-12-01 (`b8f72c0`); `check:chunks` OK on both hosts again.
- [x] Deployed 2026-12-01 (`main` at `2404e6a`). `check:chunks` OK on `cuberhub.me` and
      `app.cuberhub.me` (69 files, 5 pages each).
- [x] E2E against a production build, signed-in tests included: 124 passed, 14 skipped, 1 failed
      (the private-club flow got a 404 on reload); that spec passed 5/5 on a re-run, so a flake.
- [x] Loaded the scramble seed: daily scrambles now run to 2027-03-31.
- [x] Applied the 5 migrations of 2026-11-29 (`supabase db push`, 2026-12-01). SQL tests on live,
      rolled back: daily_friends 8/8, feedback 12/12, admin_reports 12/12, theme_sync 5/5.
      Supabase → Advisors → Performance should no longer list "Unindexed foreign keys".
- [x] `main` pushed (2026-11-26), with Cubby and 3x3 BLD merged.
- [x] Applied `20261126000000_companion.sql` (SQL test 7/7) and `20261126000100_bld_memo.sql`
      (6/6) on 2026-11-26.
- [x] Machine clock fixed (checked 2026-12-01 against a server's `Date` header).

## C. Check by hand (signed in, on the live site after the deploy)

The detailed pass for the 2026-11-29 features is `docs/verification-checklist.md`.

- [ ] **Email:** sign up with a fresh address; the confirmation arrives and isn't in spam. Then
      try a password reset.
- [ ] **Sentry:** open the site, run `setTimeout(() => { throw new Error("sentry check") })` in
      the console, and see it in Sentry.
- [ ] **Feedback and reports:** send yourself a note with the Feedback button (sidebar, More
      sheet, or Ctrl+K → "Send feedback"), then mark it handled in `/master-access/feedback`. Try
      `/master-access/reports` as `CubeHub_Admin`.
- [ ] **Theme sync:** pick Paper on your phone, then open the app on the laptop: it switches to
      Paper.
- [ ] **Daily scramble:** solve today's, pick a penalty, then "Post to the leaderboard". You get a
      rank and your row highlighted on `/home/daily`; posting again from another browser keeps
      the first result. Check the Friends tab and the share image.
- [ ] **Cron:** the day after the deploy, Vercel → Cron Jobs shows a successful run, and
      `daily_scrambles` has rows 60 days ahead.
- [ ] **Command palette:** search a friend by display name ("Riya") and by username.
- [ ] **Daily mode at laptop width:** the 2D preview shows under the timer.
- [ ] **Social:**
  - [ ] The bell on desktop.
  - [ ] The More-tab dot on a phone.
  - [ ] `/people` at phone width.
  - [ ] A private profile's request → accept → stats visible.
- [ ] **Drill Lab:**
  - [ ] Do a few reps, reload, and they're still there.
  - [ ] Mark one rep +2 and one DNF.
  - [ ] "Weakest first" brings up the slowest case.
- [ ] **Admin case editor:** sign in as `CubeHub_Admin`, go to `/master-access/algorithms`
      (there's no link), edit a case, and check the Learn page shows the change.
- [ ] **Real phone pass:** timer, Home, daily scramble and the landing page on an actual phone.

## D. Content and clean-up (before inviting testers)

- [ ] **Community:** add real Instagram and YouTube URLs and the Contribute link in
      `src/content/community.ts` (hidden while blank). Confirm the Contribute wording ("built by
      a student at IIT Palakkad…").
- [ ] **Legal:** have `/privacy` and `/terms` reviewed, then ask Claude to drop their `noindex`
      and add them to the sitemap.
- [ ] **Clean up test data:**
  - [ ] Delete `qa-test-checklist@example.com` and any other test sign-ups from `waitlist`.
  - [ ] Turn "Cubby's tip" back on for the test account if you want it.
  - [ ] Delete any test posts from `daily_results`.
  - [ ] At the final pre-beta check, remove these together: `testbot1`/`testbot2`, and the
        "E2E Club posts mvchw52f" and "8.8.8.8" clubs. They stay until then, because the e2e
        tests use them.
  - [ ] Delete the old test account `#2nd User` (`user_89946160417c`, with fake PBs like 0.02),
        or make it private.

## E. Decisions waiting on you

- [ ] **Cubby:** try it with `NEXT_PUBLIC_SHOW_CUBBY=1 npm run dev` in a private window
      (`docs/verification-checklist.md` → Cubby): the Home first-visit card, the inspection coach
      on /timer, and the tours on /stats, your profile and /settings. Then decide:
  - [ ] Is the v0 art good enough for the beta, or does Cubby wait for the final art?
  - [ ] Read the tour and coach wording (`src/content/cubby/{stats,profile,settings}.json`,
        `src/lib/companion/coach.ts`) and say what to change.
  - [ ] When happy: Vercel → `NEXT_PUBLIC_SHOW_CUBBY=1`, redeploy.
- [ ] **Branches:** keep, merge or delete `auto-run-1110` (its useful part is the saved drill
      selection) and `experiment/liquid-glass`.
- [ ] **Old press files:** delete `public/brand/cubehub-lockup-*` once you're happy with the
      `cuberhub-lockup-*` set.
- [ ] **Discord:** create a server, or leave the link out.
- [ ] **Reduced motion:** the loading cube still turns slowly (6 s) when "reduce motion" is on, on
      purpose, because it signals loading (WCAG allows essential motion). Say if you want it
      stopped completely.
- [ ] **Access tiers** (after the beta): which sets and tutorials are `free` (need an account)
      and which are `premium`. Claude can then enforce it in the database
      (`docs/access-control.md`).
- [x] **Theme across devices:** answered by `feat/theme-sync` (2026-11-29).
- [x] **Error tracking:** Sentry, via `feat/beta-ready`; only the DSN is left (A2, A3).

## F. Recurring

- [ ] After every deploy: `npm run check:chunks -- https://<production URL>`.
- [ ] Read reports in `/master-access/reports` and feedback in `/master-access/feedback`.
- [ ] A month into the beta: run the unused-index query in `docs/database.md` → Indexes review.
- [ ] Daily scrambles: the cron keeps 60 days ahead once A3 and B are done. If it ever stops,
      `node scripts/generate-daily-scrambles.mjs <start date> 60` writes a seed file to load.
