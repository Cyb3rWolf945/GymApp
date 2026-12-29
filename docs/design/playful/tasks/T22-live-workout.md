# T22 · Live workout with the coach reacting to each set

| | |
|---|---|
| Issue | #357 |
| Depends on | T05, T06, T21 (merged first) |
| Branch | `teamc/357-t22-live-workout` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
During a workout the coach sits on the exercise card and reacts to every change and every logged set.

## Read first
- Picture: `screens/each/Workout.jpg`
- Prototype: `prototype/Workout.html` (header card with the mascot and bubble, set rows, steppers, rest timer, Log button)
- `app/(app)/workout.tsx`, `src/workout/SetRow.tsx`, `src/workout/RestRing.tsx`, `src/workout/WorkoutProvider.tsx`

## Build
1. Exercise card at the top: `header` (violet) card, radius 28. Exercise name (Nunito 900 22, white), "Set <n> of <total> · Next: <next exercise>" (`#D6CEFF`). Under it, the mascot (88 px, tappable) with a white bubble showing `coachReaction(...)`:
   - while the user changes kg or reps (not logged), debounce 300 ms;
   - right after a set is logged (`logged: true`), for 4 s, then back to the not-logged line for the next set;
   - mood from the reaction; a record also fires the `record` toast (T08) and confetti.
   - Tap the mascot: cycle form tips (from the exercise cues, else: "Breathe in down, out on the push.", "Feet flat, squeeze your shoulder blades.", "Lower in 2 s. Touch, don’t bounce.").
2. Set rows: chunky rows (radius 18), done rows `accent` check circle, current row highlighted (`violetTint`, 2.5 px `violet` border). Steppers for kg (±2.5) and reps (±1) with chunky buttons.
3. The rest timer (existing `RestRing`) in `skyTint` card with "Rest" and the seconds.
4. Bottom: the lime "Log set <n> · <kg> kg × <reps>" (the screen's one lime button).
5. Keep set logic, haptics, Undo and offline queue exactly as they are.

## Tests
A pure `reactionFor(state)` adapter from the workout state to `ReactionInput`, with tests (last kg lookup, last-set detection).

## Done when
- [ ] Changing kg/reps and logging sets changes the mood and the line as in the table of T21.
- [ ] Matches `Workout.jpg`.
