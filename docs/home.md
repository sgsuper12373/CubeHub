# Home (`/home`)

What shipped. The plan, with the reasoning, is `docs/home-plan.md`; the judgement calls are in
`docs/decisions.md` → Home.

## Who sees what

| Visitor | Detected by | Default cards (main · right rail) |
| --- | --- | --- |
| Guest, first visit | no session, no local solves | Start here, Continue learning, Playground, Cubby's tip · What's new |
| Guest, returning | no session, local solves | Daily scramble, Your stats, Streak, Continue learning, Cubby's tip · What's new |
| Member, new | session, under 20 solves | Start here, Continue learning, Drill queue, Cubby's tip · Friends, Clubs, What's new |
| Member | session, 20+ solves | Daily scramble, Your stats, Continue learning, Drill queue, Next achievement, Cubby's tip · Friends, Clubs, What's new |

The greeting and quick start row (Start session, Drill due cases, Continue a series) is always
there. `Enter` presses its first button; `Space` belongs to the timer only. The card sets live in
`src/lib/home/cards.ts` (`DEFAULT_CARDS`), unit-tested in `tests/unit/home-cards.test.ts`.

## Cards

| Card | Source | Notes |
| --- | --- | --- |
| Start here | `welcome-card.tsx` | Three steps that tick from real data; hides itself for good when done |
| Daily scramble | `components/daily/daily-card.tsx` | Client card; hidden when there's no daily. See `timer.md` → Daily scramble |
| Your stats | `stats-card.tsx` | Read in the browser through the timer's repository, like `/stats` |
| Streak and daily goal | `streak-card.tsx` | Goal is per device (`cubehub.home.dailyGoal`) |
| Continue learning | `learning-card.tsx` | The series in progress; when none is, the next set on the path (`lib/learn/next-set.ts`) |
| Drill queue | `drill-card.tsx` | Due count, slowest cases, a switch suggestion |
| Next achievement | `achievement-card.tsx` | The unearned badge you're closest to (`lib/home/next-achievement.ts`) |
| Cubby's tip | `tip-card.tsx` | One tip a day from `src/content/cubby-tips.json`, dismissible for the day. With `NEXT_PUBLIC_SHOW_CUBBY=1`, Cubby's v0 face instead of the CH mark |
| Playground | `static-cards.tsx` | For first-time guests |
| Friends activity, Your clubs | `social-cards.tsx` | Signed in only; server cards in their own Suspense |
| What's new | `whats-new-card.tsx` | From `src/content/changelog.json`; dismissals per device |

## Customizing

The Customize sheet switches cards on and off and resets to the default. A layout is
`{ hidden, shown, order }`:
- **Guests:** stored in `cubehub.home.v1`.
- **Members:** stored in `user_settings.home_layout`.
- **On first sign-in:** a guest's layout is copied to the account once.

The sheet also sets the order: drag a card by its handle, or use its up/down buttons (these work
on touch and with the keyboard, where native drag doesn't). Cards move within their own column,
and the whole visible order is saved as `order` (`moveCard()` in `cards.ts`). Cards the saved
order doesn't list, such as a card added later, keep their default place after the ones it does.
The welcome card always stays first.

Unknown card ids are dropped on read, so removing a card never breaks anyone's Home.

## Analytics

Three events through `track()` from `@vercel/analytics` (`src/lib/home/analytics.ts`); they only
send on Vercel and carry no personal data:

- `home_card_click { card, action }`: one delegated listener (`home-analytics.tsx`) finds the card by
  its `data-tour="home-<id>"`. The action is a link's path (no query string) or a button's label.
- `home_customize { hidden, shown }`: each change in the Customize sheet; "default" after a reset.
- `daily_attempt { result }`: `solve`, `plus2` or `dnf` when a daily attempt ends.

Read them in Vercel → Analytics → Events for the Home review after the beta.

## Tests

- **Unit:** `home-cards`, `home-content`, `home-daily-goal`, `home-drill-queue`,
  `home-snapshot`, `next-achievement`, `home-analytics`, `daily-scramble` (ordering is in `home-cards`).
- **E2E:** `tests/e2e/home.spec.ts` (guest first visit, Enter/Space, guest and member layouts
  surviving a reload, a guest reorder surviving a reload, signed-in `/login` → `/home`) and `daily-scramble.spec.ts`.

## Daily scramble, round 2 (2026-11-29)

- **Friends tab** on `/home/daily` (signed in): you and the people you follow, DNFs last. RPC
  `get_daily_friends_board`.
- **Share image:** Share sends a 1080×1350 image with the text on phones; **Save image**
  downloads it anywhere.
- **Scrambles load themselves:** `/api/cron/daily-scrambles` (Vercel Cron, 02:00 IST) keeps 60
  days loaded from `src/data/daily-scrambles.json` (to 2029-11-28). Regenerate with
  `node scripts/generate-daily-scrambles.mjs <first-day> <days> --json`.
