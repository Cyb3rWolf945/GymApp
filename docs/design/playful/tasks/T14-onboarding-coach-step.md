# T14 · Onboarding: Welcome with the coach and Pick your coach first

| | |
|---|---|
| Issue | #353 |
| Depends on | T07, T13 (merged first) |
| Branch | `teamc/353-t14-onboarding-coach-step` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The coach greets you on Welcome and you pick your coach right after it, so every later step shows the coach you chose.

## Read first
- Pictures: `screens/each/OnbWelcome.jpg`, `OnbCoach.jpg`
- Prototype: `prototype/OnbWelcome.html`, `prototype/OnbCoach.html`
- `packages/shared/src/onboarding/flow.ts` (`coachStyle` is step 13 today), `packages/shared/src/onboarding/profileEdit.ts`, `src/onboarding/steps.tsx` (`Welcome`, `CoachStyleStep`), `src/coach/CoachPicker.tsx` (T07), `src/coach/mascot.ts` (T06)
- `src/analytics/track.ts` (screen numbers are sent with step events)

## Build
1. Move `coachStyle` to right after `welcome` in `ONBOARDING_STEPS` and renumber `screen` 1–14 in the new order. Fix every test in `packages/shared` that asserted the old order or numbers.
2. `CoachStyleStep` renders `CoachPicker` (T07). Picking a mascot sets `answers.coachStyle = styleForMascot(kind)` and saves the mascot on the device (`MASCOT_STORAGE_KEY`), so the bubbles on later steps use it before any account exists. Default selection: Kett. The Continue button reads `coach.coachMe(name)` ("Coach me, Kett").
3. Welcome (`prototype/OnbWelcome.html`): the big mascot (Kett until a coach is picked; 200 px) on a soft violet stage, tappable: each tap cycles its line ("Hi, I’m Kett!" → "I’ll be your coach." → "Ready when you are." → "Tap again!") and plays the pop. Keep the existing title, buttons and the "I already have an account" link.

## Tests
- `packages/shared` flow tests updated for the new order.
- E2E `funnel.spec.ts`: the second screen is the coach picker; pick Blaze, continue, and the next step's bubble shows Blaze (`getByLabel('Blaze, ...')`).

## Done when
- [ ] Order is Welcome → Pick your coach → Goal → … and the chosen coach appears on every later step.
- [ ] The saved profile still gets `coach_style` (calm/direct/hype) as before.
