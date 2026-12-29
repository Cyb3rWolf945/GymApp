# T13 · Onboarding header and coach bubble on every step

| | |
|---|---|
| Issue | #353 |
| Depends on | T03, T05, T06 (merged first) |
| Branch | `teamc/353-t13-onboarding-bubble` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Every onboarding step gets the new header (back button and lime progress bar) and the coach with a speech bubble that reacts to the answer.

## Read first
- Pictures: `screens/each/OnbGoal.jpg`, `OnbBody.jpg`, `OnbDays.jpg`
- Prototype: `prototype/OnbGoal.html`, `OnbBody.html`, `OnbDays.html` (the `@@OBHEAD@@` and `@@BUBBLE@@` blocks are described in `docs/design/playful/README.md`; the lines per answer are in each `renderVals()`)
- `app/onboarding/[step].tsx` (step frame: title, body, Continue), `src/onboarding/steps.tsx` (`STEP_BODIES`), `packages/shared/src/onboarding/flow.ts` (`ONBOARDING_STEPS`, 14 steps)

## Build
1. `src/onboarding/OnboardingHeader.tsx`: a 44 px round back button (`surface`, 3 px `cardShadow`, chevron) and a progress bar to its right: track `track`, height 16, radius 8, fill `accent` with a 3 px `accentShadow` inset at the bottom, width = step index / visible steps. Animate the width change (250 ms) except with Reduce Motion. Replace the current header in `[step].tsx`.
2. `src/onboarding/CoachBubble.tsx`, props `{ title: string; sub?: string; mood?: MascotMood }`: the user's mascot (`useCoach().kind`, 96 px) on the left and a white speech bubble on the right (radius 20, 3 px `cardShadow`, a small tail pointing at the mascot, title Nunito 900 17, sub Nunito 700 14 `muted`). When `title` changes, the bubble pops (`PopIn`). `accessibilityLiveRegion="polite"` on the bubble so screen readers hear the new line.
3. `src/onboarding/coachLines.ts` (pure): `coachLine(stepId: StepId, answers: PartialAnswers): { title: string; sub?: string; mood: MascotMood }`. Lines from the prototypes; examples:
   - `goal`: none yet → happy "What are we going for?"; `cut` → cheer "Lean and strong. Love it."; `bulk` → cheer "Let’s build some muscle!"; `recomp` → happy "Both at once? Smart."
   - `basics`: happy "Just the basics." / "I use this for your calories. It stays private."
   - `availability`: by days: 2 → "Two days is a great start."; 3–4 → "That’s the sweet spot."; 5+ → cheer "Big week! I’ll add rest days."
   - Every other step: happy, the step's existing title as the bubble title and no sub (so no step is left without a bubble).
4. Place `CoachBubble` at the top of every step body except `welcome` (T14) and `consents`.

## Tests
`coachLines.test.ts`: each listed branch, and that every `StepId` returns a line.

## Done when
- [ ] Every step shows the header and the bubble; lines change with the answers.
- [ ] `apps/e2e/tests/funnel.spec.ts` still passes (update selectors only if needed).
