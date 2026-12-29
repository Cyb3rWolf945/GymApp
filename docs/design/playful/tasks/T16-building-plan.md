# T16 · Building your plan: the coach at work

| | |
|---|---|
| Issue | #354 |
| Depends on | T05, T06 (merged first) |
| Branch | `teamc/354-t16-building-plan` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
While the plan is built, the coach thinks out loud: a bubble line per step, a lime progress bar, 5 steps that tick off, and result chips that pop in.

## Read first
- Picture: `screens/each/OnbBuild.jpg` (top half: the build; the sheet is T17)
- Prototype: `prototype/OnbBuild.html` (`renderVals()` has the steps, lines, chips and timings)
- `app/onboarding/generating.tsx` (signed out: calories done, then the account modal opens after `ACCOUNT_MODAL_DELAY_MS`), `app/(app)/generating.tsx` (signed in: the real generation), `src/plan/GenerationSteps.tsx`, `src/plan/BuildingOrb.tsx`, `src/plan/useGeneration.ts`

## Build
1. `src/plan/BuildSteps.tsx` replaces `BuildingOrb` + `GenerationSteps` on both generating screens (keep the old files if other screens import them).
   - Mascot (170 px, mood `think` while working, `cheer` when done) with a bubble. Lines per step: "Crunching your numbers…", "Picking your exercises" → "Moves you’ll actually enjoy.", "Cooking up your week…" → "Rice, chicken, berries…", "Making your shopping list", "Checking it all twice" → "My QA buddy double-checks."; done: "Done! Look at this!".
   - Title "Building your plan…" (Nunito 900 28), sub "About 20 seconds. <Name> is on it."
   - Lime progress bar (as in T13's header bar).
   - 5 step rows: Working out your calories, Picking your exercises, Planning 7 days of meals, Making your shopping list, Checking it all twice. Each shows a spinner while active, then a lime check that pops; pending rows are `muted`.
   - Result chips that pop in as steps finish: "<kcal> kcal", "<n> workouts", "<g> g protein", "<n> meals", "Checked".
2. Drive the steps from real state:
   - Signed out (`app/onboarding/generating.tsx`): step 1 done at once (calories are computed on the device), steps 2–5 advance on a timer (1.2 s each) but **stop at step 4** until the account exists; keep the account modal timing.
   - Signed in (`app/(app)/generating.tsx`): map `useGeneration` states onto the steps; if it only has "pending/done", advance on the timer but never mark step 5 before the real result.
   - Pure helper `buildProgress(elapsedMs, realDone)` → `{ activeIndex, pct }` with tests.
3. Keep every failure and retry path and their copy as they are.

## Tests
`buildProgress` tests (timer cap, real done jumps to the end). Existing `generation.spec.ts` E2E passes.

## Done when
- [ ] Matches the top of `OnbBuild.jpg`. Errors still show the retry.
