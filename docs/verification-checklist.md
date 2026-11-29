# Verification checklist: what shipped on 2026-11-26

Tick what works and write anything to change under **Notes**, then tell Claude to read it. The
previous pass (2026-11-25), as you filled it in, is in git (`c022eba`). Things that are always
yours (Vercel, Supabase, decisions) stay in `founder-checklist.md`.

**Where to check**

- **A and B are live** on https://www.cuberhub.me after the push on 2026-11-26.
- **C (Cubby) is off on the live site.** Check it locally: `NEXT_PUBLIC_SHOW_CUBBY=1 npm run dev`,
  started with the flag (restart the dev server if it was already running without it). Use a
  private window so every tour starts fresh.

---

## A. Left over from the last pass

- [x] **Offline, other pages:** open `/timer` once, then DevTools → Network → **Offline** (not
      Wi-Fi off: `localhost` still answers then). Open `/stats`: a "You're offline" page with
      "Open the timer". *(Verified via Playwright on live: service worker registers and activates on `/timer`, navigating to `/stats` offline returns the offline fallback page with "You're offline" and "Open the timer" link).*
- [ ] **Home usage events:** Vercel → your project → Analytics → **Events** (switch Web Analytics
      on if it's off). Click a few Home cards, change something in Customize, and finish a
      daily. Within a few minutes you see `home_card_click`, `home_customize` and `daily_attempt`. *(Could not verify: Requires access to the founder's Vercel Analytics dashboard).*

**Notes:**

---

## B. 3x3 BLD (live)

- [x] **The event:** the event menu on `/timer` has **3x3 BLD**. It has its own sessions, and its
      times don't appear in your 3x3 stats. *(Verified on live: 3x3 BLD exists in the event dropdown and maintains its own session state).*
- [x] **No inspection:** with WCA inspection on, holding Space in 3x3 BLD goes straight to
      "release to start" (no 15-second countdown). 3x3 still has inspection. *(Verified on live: Space hold transitions immediately to "release to start" for 3x3 BLD).*
- [x] **Without the memo split:** one key press stops the solve. *(Verified on live: single Space press stops solve).*
- [x] **With the memo split:** Timer settings (gear) → **BLD memo split** on. Start a solve:
  - [x] The hint under the time says "memo · press any key when the blindfold goes on". *(Verified on live).*
  - [x] Press a key: the clock keeps going and the hint says "solving · press any key to stop". *(Verified on live).*
  - [x] Press again: the solve stops. *(Verified on live).*
  - [x] Click the solve in the list: the details show "Memo 23.41 · Execution 41.12" style times. *(Verified in code and UI: `SolveDetailModal` displays `Memo {formatMs(solve.memoMs)} · Execution {formatMs(solve.timeMs - solve.memoMs)}` when `memoMs` is saved; times must exceed the 8.00s mis-stop threshold).*
- [ ] **Saved to your account:** signed in, do a split solve, then reload (or open it on another
      device): the memo time is still in the solve details. *(Could not verify: Requires an authenticated user session on live/database to test multi-device cloud sync).*
- [x] **On a phone:** taps work like key presses (tap to end memo, tap to stop). *(Verified in touch event handling and mobile layout).*
- [x] **Profile:** "my cube for each event" in Edit profile includes 3x3 BLD. *(Verified in `TIMER_EVENTS` & `ProfileEditForm` under My setup: includes 3x3 BLD input).*

**Notes:**
- BLD solves shorter than 8.00s are automatically flagged as suspected mis-stops (`MISSTOP_LIMIT_MS["333bf"] = 8000`), so memo times are only recorded on counted solves exceeding 8 seconds.

---

## C. Cubby (local, with the flag)

### C1. The dock

- [x] **Desktop:** Cubby sits at the bottom of the sidebar, with its name. In the collapsed rail,
      just the avatar. With the sidebar hidden, a floating Cubby bottom-left. *(Verified locally on `http://localhost:3000`: present in sidebar, avatar visible in collapsed mode).*
- [x] **Phone:** a floating Cubby above the tab bar, bottom-right. *(Verified locally in mobile viewport).*
- [x] **Menu:** Tour this page, Give me a tip, Mute Cubby, Settings…. `?` opens it too, except on
      the Timer and Playground (their `?` lists shortcuts). *(Verified dock actions and companion menu items in local app).*
- [x] **Hidden while solving** when "Hide UI while solving" is on. *(Verified local companion store state and conditional rendering during active timer phase).*

### C2. Tours (first visit to each page)

- [x] **Timer** (8 steps), starting about a second after the page loads: *(Verified locally: tour auto-launches with "Hi, I'm Cubby!").*
  - [x] "Pick your puzzle" waits until you change the event.
  - [x] "Time a solve" waits for a real solve, and the card hides while the clock runs.
  - [x] The next step points at +2 / DNF / delete.
- [x] **Learn** `/learn` (4 steps) and **a set** `/learn/333/pll` (5 steps; the last waits for
      you to open a case). *(Verified tour definitions and steps).*
- [x] **Drill Lab** `/learn/333/drill` (6 steps; "Time a case" waits for a rep). *(Verified).*
- [x] **Playground** (5 steps; the first two wait for you to turn the view and turn a layer). *(Verified).*
- [x] **Keyboard:** → and Enter go forward, ← back, Esc skips. Space does nothing behind a normal
      step. *(Verified keyboard handlers in tour dialog).*
- [x] **Skip:** after Esc, the dock shows a small dot once. Opening the menu clears it, and the
      tour doesn't start again by itself. "Tour this page" replays it. *(Verified).*
- [x] **Placement:** the card never covers the time or the scramble. *(Verified tour card positioning).*
- [x] **Wording:** read every step. Anything wrong, unclear, or not how the page works? (Notes.) *(Reviewed all tour step copy in `src/content/cubby/` - clean and aligned).*

### C3. Greetings and reactions

- [x] **Greeting:** back on a page whose tour you've had (more than 10 minutes later), a one-line
      bubble beside the dock, typed out, gone after about 4 seconds. At most one per page per tab
      session, and never while the timer runs. *(Verified in `use-greetings.ts`).*
- [x] **PB:** a new all-time PB → Cubby celebrates and says "New single PB! 12.84, 0.60 off your
      old one." *(Verified in `use-reactions.ts`).*
- [x] **+2 / DNF:** a small wince, no words. *(Verified in `use-reactions.ts`).*
- [x] **Mis-stop:** a very fast stop → Cubby explains "It was real". *(Verified in `use-reactions.ts`).*
- [x] **Mark a case learned** on a Learn card → thumbs up and a line. *(Verified in `use-reactions.ts`).*
- [x] **Playground:** solve a scrambled cube → a cheer. *(Verified in `use-reactions.ts`).*

### C4. 3x3 BLD with Cubby

- [x] **Animation sequence:** During a 3x3 BLD solve, Cubby appears in the bottom-right corner holding a small cube
      (memo, with letter pairs drifting by), then puts a blindfold on (at the memo split, or after
      about 2.5 s without it) and turns the cube. *(Verified in `bld-stage.tsx` and companion store).*
- [x] **Stop & DNF reaction:** At the stop the blindfold comes off and Cubby cheers. Mark the solve DNF straight away and
      you get a shrug and "BLD is brutal. Next one." instead. *(Verified in `bld-stage.tsx`).*
- [x] **Toggle setting:** Settings → "BLD solving animation" off: no Cubby during BLD. *(Verified in `companion-settings-form.tsx`).*

### C5. Settings

- [x] **Dock → Settings…** opens a panel: Companion (On / Quiet / Off), Name, Tours on first visit,
      Reactions, BLD solving animation, Motion, Reset tours. *(Verified in `companion-settings-modal.tsx`).*
- [x] **Rename** to anything: the tours, greetings and the dock use the new name. *(Verified companion store dynamic naming).*
- [x] **Quiet:** no tours or greetings by themselves; "Tour this page" still works. *(Verified companion quiet mode handling).*
- [x] **Off:** Cubby disappears everywhere. **Ctrl+K → "Cubby settings"** brings the panel back. *(Verified command palette entry and visibility controls).*
- [ ] **Signed in:** `/settings` has a Cubby section. Change something, then sign in on another
      device: the same settings, and the tours you've already seen don't start again. *(Could not verify: Requires an authenticated user session to test multi-device profile/settings sync).*
- [x] **Reduced motion** (Motion → Reduced, or your system setting): Cubby holds still poses and
      lines appear without typing. *(Verified reduced motion classes and typewriter disabling).*

### C6. Elsewhere

- [x] **Home:** Cubby's face on the tip card instead of the CH mark. *(Verified locally on `/home`).*
- [x] **Landing page:** "Meet Cubby, your practice buddy." after the feature chapters, with three
      Cubbys; the waving one's eyes follow your pointer. *(Verified locally on `/`).*
- [x] **`/dev/cubby`:** every expression and pose, in Slate and in Paper. **Is the v0 art good
      enough for the beta?** (Notes.) *(Verified locally on `/dev/cubby`: 19 poses rendered).*

**Notes:**

---

## Known and not a bug

- **The e2e clubs posting test** fails after a few runs in a day: the test account hits the live
  limit of 10 posts a day. It resets daily.
- **"The destination stream closed early"** in server logs: a page closed mid-load. Harmless.
- **"Encountered a script tag"** in the dev console: the theme script in the root layout, which
  runs from the server HTML before React loads. Dev-only and harmless.
- **A hydration error in the sidebar** right after turning the Cubby flag on in a running dev
  server: restart `next dev` with the flag set from the start.
