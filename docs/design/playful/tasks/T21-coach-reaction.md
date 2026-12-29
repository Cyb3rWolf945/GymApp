# T21 · coachReaction logic for live sets

| | |
|---|---|
| Issue | #357 |
| Depends on | nothing (merged first) |
| Branch | `teamc/357-t21-coach-reaction` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
A pure function that decides what the coach says during a workout.

## Read first
- `docs/DESIGN.md` §5.6 (table)
- Prototype: `prototype/Workout.html` `renderVals()` (all lines)
- `packages/shared/src/workout/` (`session.ts`, `e1rm.ts`: how records are detected), `packages/shared/src/ai/coach.ts` (`CoachStyle`)

## Build
`packages/shared/src/workout/coachReaction.ts`, exported from the workout index:
```ts
export interface ReactionInput {
  style: CoachStyle;
  setIndex: number;      // 0-based
  totalSets: number;
  targetReps: number;
  lastKg?: number;       // same set last session
  kg: number;
  reps: number;
  logged: boolean;       // false while the user is still adjusting kg/reps
  isRecord?: boolean;
}
export function coachReaction(i: ReactionInput): { mood: 'happy' | 'cheer' | 'think' | 'sad'; line: string }
```
Rules, first match wins:

| Case | Mood | calm line |
|---|---|---|
| logged and `isRecord` | cheer | "New best! <kg> kg × <reps>." |
| logged and last set (`setIndex === totalSets - 1`) | cheer | "All <totalSets> sets done. That’s the job." |
| logged, `reps >= 10` and `reps > targetReps` | happy | "10 reps? Too easy. Add 2.5 kg next set." (use the real number) |
| logged, `reps < 6` | think | "Tough one. Rest 30 s more, then drop 2.5 kg." |
| logged, `lastKg` and `kg > lastKg` and `reps >= targetReps` | cheer | "+<kg − lastKg> kg and all <reps> reps. Strong!" |
| logged, otherwise | happy | "Same as last time. Solid." |
| not logged, `reps < 6` | think | "Under 6 reps? Try 2.5 kg less." |
| not logged, `lastKg` and `kg > lastKg` | happy | "Going heavier? Love it." |
| not logged, `lastKg` and `kg < lastKg` | happy | "Lighter today is fine. Form first." |
| not logged, otherwise | happy | "Set <setIndex + 1>: <kg> kg. Last time <lastKg>. You’ve got this." (without the "Last time" part when unknown) |

Write `direct` and `hype` variants of every line in the same table shape (`direct`: short, numbers first, e.g. "Record. 65 × 8."; `hype`: energetic, e.g. "NEW BEST! 65 × 8! Let’s go!"). No guilt, no insults. Format kg with at most one decimal, no trailing ".0".

## Tests
`coachReaction.test.ts`: every row for `calm`, the order of precedence (record beats last set), one line for each of `direct` and `hype` per case, number formatting (62.5, 60).

## Done when
- [ ] Tests pass. No UI.
