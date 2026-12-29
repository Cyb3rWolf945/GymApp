# T18 · Today: violet header and week strip

| | |
|---|---|
| Issue | #355 |
| Depends on | T03, T05, T06 (merged first) |
| Branch | `teamc/355-t18-today-header` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Today opens with a violet header: avatar, greeting, streak and a week strip where missed days look clearly missed.

## Read first
- Pictures: `screens/each/Main.jpg`, `MainDark.jpg`
- Prototype: `prototype/Main.html` (header, week strip states, chat and bell buttons; `dark` prop)
- `app/(app)/(tabs)/index.tsx` (`Today`), `src/ui/DayChips.tsx` (states from `weekChips` in `@gymapp/shared`: done, planned, missed, rest, today), `app/(app)/profile.tsx`

## Build
1. `src/home/TodayHeader.tsx`: `header` card (violet in light, `#2A2160` in dark), radius 28, padding 20, at the top of Today (replaces the current page header there).
   - Row 1: avatar (44 px circle, initials on `violetDeep`, opens `/profile`, label "Open your profile"), then the date (Nunito 800 13, `#D6CEFF`) over "Hi <name>" (Nunito 900 24, white). Right side: a **chat** and a **bell** round button (44 px, white 15 % fill, white icon). The bell has a coral dot when there is something unread.
   - Row 2: the streak chip ("<n> day streak", flame icon, `sun` fill, `onSunTint`... use `#1D1A33` text on `sun`).
   - Row 3: the week strip.
2. Show chat and bell **only when their routes exist**: add `FEATURES = { chat: false, notifications: false, community: false }` in `src/config/features.ts`; T31, T33 and T29 turn them on.
3. Week strip (`DayChips` gets a `variant="header"` used here; the default look stays for other screens): 7 circles 40 px with the weekday letter above and the **date number inside**:

   | State | Circle | Number | Extra |
   |---|---|---|---|
   | done | `accent` fill | `onAccent` | small check under |
   | today | white fill | `violetDeep` (dark: `#2A2160`) | a 3 px lime ring that fills with week progress (existing `progress`) |
   | planned | white 20 % outline 2 px | white | — |
   | missed | `#1D1A33` fill (dark: `#0B0A18`), dashed 2 px `coral` border | `coral`, struck through | "Missed" label under (Nunito 800 9, `#FFB3A1`) |
   | rest | none | white 60 % | — |

   Labels for screen readers: "Mon 12, done" etc. (existing `en.home.week` strings).
4. Pure style map `dayChipStyle(state, scheme)` in `src/ui/designLogic.ts` with tests.

## Tests
`designLogic.test.ts`: `dayChipStyle` for every state, both schemes; missed has the dashed border and strike.

## Done when
- [ ] The header matches the top of `Main.jpg` and `MainDark.jpg`.
- [ ] The avatar opens the profile; chat/bell are hidden until the flags turn on.
