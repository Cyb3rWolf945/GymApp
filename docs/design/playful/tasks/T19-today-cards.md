# T19 · Today: missed-day card, workout card, rings and Community strip

| | |
|---|---|
| Issue | #355 (this task closes it) |
| Depends on | T10, T18 (merged first) |
| Branch | `teamc/355-t19-today-cards` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The rest of Today: a kind missed-day card with the sad coach, the workout card, three compact rings, and the Community shortcut.

## Read first
- Pictures: `screens/each/Main.jpg`, `MainDark.jpg`
- Prototype: `prototype/Main.html`
- `app/(app)/(tabs)/index.tsx`, `src/home/WorkoutHero.tsx`, `src/ui/ProgressRing.tsx`, `src/plan/ScheduleSheet.tsx` (moving workout days), `src/home/useWater.ts` (T10), `src/config/features.ts` (T18)

## Build
1. **Missed-day card** (only when the latest planned day before today is missed and not dismissed): `surface` card with a 2.5 px `missed.border` and `missed.tile` header strip. Left: the user's mascot (72 px, `sad`). Right: title "You missed <Workout>" (Nunito 900 16, `missed.title`), sub "No stress. Let’s fit it in." (`muted`), a 7-segment bar of the week (done `accent`, missed `missed.stripe`, others `track`). Buttons: "Move to <next free day>" (`secondary`) and "Skip it" (`ghost`).
   - Move: use the existing schedule update in `ScheduleSheet` / `useUpdatePlan` if it can move one workout; otherwise open `ScheduleSheet`. Toast `missed`: "Moved to <day>" with **Undo**.
   - Skip: hide the card for that date (device storage key `fuelift.missedDismissed.<date>`). Toast: "Skipped. Fresh start tomorrow." with **Undo**.
   - Pure `missedCard(chips, today, dismissed)` → `{ workoutName, date, nextFreeDay } | null` with tests.
2. **Workout card** (`WorkoutHero`): white card radius 28, a coral icon tile, the workout name (Nunito 900 22), "<n> exercises · <min> min", and the lime **Start workout** (the screen's one lime button). Rest day: the mascot `sleep` and "Rest day. You earned it."
3. **Rings**: 3 compact `ProgressRing`s in a row in one card (64 px each): kcal (`coral`), protein (`violet`), water (`sky`, from `useWater`). Value inside (Nunito 900 14), label under (Nunito 800 11 `muted`).
4. **Community strip** (only when `FEATURES.community`): one-line teal card (`tealTint`, `onTealTint` text), three small avatars, "<n> people like you hit a win today", chevron, opens `/community`.
5. Keep the existing cards (weekly check-in, weekly changes, plan outdated, meals) below, with the new card look.

## Tests
`missedCard` tests (no missed day, missed + dismissed, next free day skips planned days).

## Done when
- [ ] Today matches `Main.jpg` and `MainDark.jpg` (Community strip hidden until T29).
- [ ] Move and Skip both have Undo.
- [ ] Closes #355.
