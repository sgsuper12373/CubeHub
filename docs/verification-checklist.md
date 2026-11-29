# Verification checklist: the 2026-11-29 run

Tick what works and write anything to change under **Notes**, then tell Claude to read it. The
previous pass (2026-11-26), as you filled it in, is in git (`c8e7599`). Things that are always
yours (Vercel, Supabase, decisions) stay in `founder-checklist.md`.

**Where to check.** Everything here is on branches, not on the live site yet
(`docs/run-report-2026-11-29.md` → Branches). Check a branch locally with
`git switch <branch> && npm run dev`. Signed-in checks need the migrations from
`founder-checklist.md` sections 8–11 applied first. Before any signed-in check, fix this
machine's clock (it's about 5h20m fast, so Supabase sessions expire immediately).

---

## A. Left over from the last pass

- [ ] **Home usage events:** Vercel → Analytics → **Events**. Click a few Home cards, change
      something in Customize, finish a daily. You see `home_card_click`, `home_customize` and
      `daily_attempt`.
- [ ] **BLD memo saved to your account:** signed in, do a split solve, reload (or open it on another
      device): the memo time is still in the solve details.
- [ ] **Cubby settings follow the account:** signed in, change something in Settings → Cubby, sign
      in on another device: the same settings, and tours already seen don't start again.

**Notes:**

---

## B. Daily scramble, round 2 (`feat/daily-2`)

- [ ] **Save image:** solve today's daily, then **Save image**: a 1080×1350 PNG with the day, your
      time, your place and streak, in the current theme. The wordmark says "cuberhub".
- [ ] **Share on a phone:** Share opens the share sheet with the image *and* the text (WhatsApp,
      Instagram). On a laptop, Share still copies the text.
- [ ] **PB card:** a new all-time PB's share image also says "cuberhub" now.
- [ ] **Friends tab** (signed in, after `20261129000000_daily_friends.sql`): `/home/daily` →
      Friends shows you and the people you follow, DNFs last without a place. Someone who blocked
      you, or a private profile you only requested, isn't there.
- [ ] **Before the migration:** the Friends tab says "isn't available yet"; Everyone still works.
- [ ] **The cron, after deploy** (with `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` set): the next
      day, Vercel → Cron Jobs shows a 200, and `daily_scrambles` reaches 60 days ahead.

**Notes:**

---

## C. Beta readiness (`feat/beta-ready`)

- [ ] **Feedback, desktop:** the sidebar has **Feedback** above Settings. It opens a panel from the
      right; the text box is focused; Escape closes it.
- [ ] **Feedback, phone:** More → **Send feedback** opens it from the bottom.
- [ ] **Ctrl+K → "Send feedback"** opens it over the page you're on.
- [ ] **Sending** (after `20261129000100_feedback.sql`): "Thanks! We read every note." The note is
      in `/master-access/feedback` with the page it came from.
- [ ] **The limit:** a sixth note in a day says "You've sent 5 notes today".
- [ ] **Report queue** (after `20261129000200_admin_reports.sql`), as `CubeHub_Admin`:
      `/master-access/reports` lists open reports with the reporter, the author, the club and an
      excerpt.
  - [ ] **Hide post** on a reported post: it disappears from the club for everyone else, its
        author included; the queue marks it "Hidden"; **Show again** brings it back.
  - [ ] **Make profile private** and **Ban from club** ask first, then work.
  - [ ] **Reviewed / Dismiss** move a report to Handled; **Reopen** brings it back.
- [ ] **Signed in, not an admin:** `/master-access/reports` sends you away.
- [ ] **Sentry** (after `NEXT_PUBLIC_SENTRY_DSN`): an error thrown in the console reaches Sentry,
      with no email or cookies in it.

**Notes:**

---

## D. Theme on the account (`feat/theme-sync`)

After `20261129000400_theme_sync.sql`:

- [ ] Signed in on the laptop, pick **Paper**. On the phone (signed in), open the app: it switches to
      Paper once, then stays.
- [ ] Pick **Slate** on the phone; the laptop follows on its next visit.
- [ ] Signed out, the theme stays per browser, as before.
- [ ] No flash of the wrong theme on normal page loads.

**Notes:**

---

## E. Cubby, round 2 (`feat/cubby-2`, with `NEXT_PUBLIC_SHOW_CUBBY=1`)

Use a private window, so every tour starts fresh.

- [ ] **Home questions:** "Help Cubby set up Home for you": pick an answer or two, **Done**. Home
      reorders (e.g. Learning CFOP → Drill first). Reload: the card doesn't come back.
- [ ] **Not now** hides it for good. Cubby's settings → **About you** changes the answers.
- [ ] **2x2 as main puzzle** (signed in, nothing learned yet): Learn's "Up next" and Home's learning
      card point at the 2x2 beginner set.
- [ ] **Inspection coach:** Cubby's settings → **Inspection coach** on. On /timer, start inspection:
      "Find your cross first…", then "8 seconds…" and "12 seconds…". Starting the solve hides it at
      once. Tapping where the hint is behaves exactly as tapping anywhere else.
- [ ] **Off by default:** a fresh browser has no hint during inspection.
- [ ] **New tours:** `/stats`, your own profile, `/settings` each start a 4-step tour once. Someone
      else's profile has no tour.
- [ ] **Wording:** read the new tours and the coach lines. Anything wrong? (Notes.)

**Notes:**

---

## Known and not a bug

- **Signed-in e2e tests fail on this machine** while its clock is 5h20m fast: Supabase sessions look
  expired. Not a code problem; fix the clock.
- **The e2e clubs posting test** now *skips* (instead of failing) when the test account hits the
  live limit of 10 posts a day. It resets daily.
- **"The destination stream closed early"** in server logs: a page closed mid-load. Harmless.
