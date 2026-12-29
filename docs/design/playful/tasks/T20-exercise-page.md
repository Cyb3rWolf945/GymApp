# T20 · Exercise how-to page

| | |
|---|---|
| Issue | #356 (this task closes it) |
| Depends on | T03, T05 (merged first) |
| Branch | `teamc/356-t20-exercise-page` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The exercise page teaches the move: today's numbers, an animated step demo, a coach tip, muscles and history.

## Read first
- Picture: `screens/each/Exercise.jpg`
- Prototype: `prototype/Exercise.html` (chips, demo card, tabs, steps, avoid cards, bottom buttons)
- `app/(app)/exercise/[slug].tsx` (data loading, existing sections), `src/exercise/StepFigures.tsx`, `packages/shared/src/exercise/detail.ts` and `poses.ts`

## Build
Keep the data loading; change the layout.
1. Header: back button, the exercise name (Nunito 900 26), a save (bookmark) toggle. Chips: "<sets> × <reps>" (today's plan, when opened from a workout), "<kg> kg" (last weight), the equipment (from the exercise).
2. **Demo card** (`header` violet, radius 28): the existing `StepFigures` poses, stepped through automatically (one step every 1.6 s), with a phase pill ("Lower", "Press"...), a tempo pill ("2 s down"), a play/pause button and step segments under it (tap a segment to jump). Static on the first step with Reduce Motion, segments still tappable.
3. Tabs (`SegmentedControl`): **How to** / **Muscles** / **History**.
   - How to: the steps (number in a lime circle, text), the active step highlighted in sync with the demo; a coach tip card (mascot 56 px, `think`, tip text from the exercise cues); two "Avoid" cards (`coralTint`, alert icon) from the exercise's mistakes, if the data has them.
   - Muscles: the existing body map and muscle bars.
   - History: the existing chart of recent sessions and "Your best: <kg> × <reps>".
4. Bottom bar: "Swap" (`secondary`; opens the existing `SwapSheet`; toast with Undo) and "Start sets" (lime; starts or resumes the workout at this exercise, or is hidden when not opened from a plan).
5. Pure `demoStep(elapsedMs, steps, playing)` with tests.

## Tests
`demoStep` tests. E2E `exercise-detail.spec.ts` passes; add: the tabs switch, the play button pauses.

## Done when
- [ ] Matches `Exercise.jpg`. Every exercise in the seed opens without errors (missing data hides that section).
- [ ] Closes #356.
