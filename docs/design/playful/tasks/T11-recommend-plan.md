# T11 · recommendPlan logic

| | |
|---|---|
| Issue | #352 |
| Depends on | nothing (merged first) |
| Branch | `teamc/352-t11-recommend-plan` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
A pure function that picks the plan the coach recommends, and why.

## Read first
- `docs/DESIGN.md` §5.9; `docs/SPEC.md` (tiers: Basic workouts only, Pro adds meals and the scanner, Elite adds coach chat and 3D)
- `packages/shared/src/payments/` (`PAID_TIERS`, `PaidTier`), `packages/shared/src/onboarding/schema.ts` (`GOALS`: `cut | bulk | recomp`, `daysPerWeek`, diet answers)
- Prototype copy: `prototype/Paywall.html` `renderVals()`

## Build
`packages/shared/src/payments/recommend.ts`, exported from the package index:
```ts
export interface RecommendInput { goal?: 'cut' | 'bulk' | 'recomp'; daysPerWeek?: number; wantsMeals?: boolean; wantsChat?: boolean }
export interface Recommendation { tier: PaidTier; reasons: string[]; line: string }
export function recommendPlan(input: RecommendInput): Recommendation
export function pickLine(recommended: PaidTier, picked: PaidTier): { mood: 'happy' | 'think' | 'cheer'; line: string }
```
Rules, in order:
1. `wantsChat` → `elite`.
2. `wantsMeals` or goal `cut` or `bulk` → `pro`.
3. Otherwise → `basic`.

`wantsMeals` is true when the onboarding diet step was answered with anything other than "skip" (check the field names in `schema.ts`; if unsure, true when `diet` is set). `wantsChat` has no onboarding answer yet: default false.

Reasons (max 3, in this order, only when known): `Goal: lose fat` / `Goal: build muscle` / `Goal: recomp`; `<n> workouts a week`; `Wants meal plans`.

Lines:
- `line` for pro: "Pro fits you best: you want <muscle|to lose fat>, you train <n> days and you want your meals planned." Basic: "Basic fits you: workouts only, made for you." Elite: "Elite fits you: you want to ask me things often."
- `pickLine`: same tier → cheer "Good pick!"; picked basic below pro → think "Basic covers workouts only. You told me food matters too, so you’d miss your meal plans."; picked elite above pro → happy "Elite adds chat with me and 3D tracking. Great if you like to ask questions often."; other combinations → happy "That works too."

## Tests
`recommend.test.ts`: at least 8 cases covering each rule, reason order and the 3-reason cap, missing fields, and every `pickLine` branch.

## Done when
- [ ] Tests pass. No UI in this task.
