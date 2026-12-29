# T17 · Account and plan sheet after the build

| | |
|---|---|
| Issue | #354 (this task closes it) |
| Depends on | T12, T16 (merged first) |
| Branch | `teamc/354-t17-account-sheet` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
When the plan is ready the coach cheers, and the existing account modal slides up as a two-step sheet: save your plan, then pick your plan.

## Read first
- Picture: `screens/each/OnbBuild.jpg` (the sheet)
- Prototype: `prototype/OnbBuild.html` (step dots, sign-in buttons, compact plan picker, "Welcome back" mode)
- `src/onboarding/AccountModalProvider.tsx` and `src/onboarding/accountModal.ts` (the state machine: `delay_passed`, `reopen`, `closed_account`...), `src/billing/PlanPicker.tsx` (with `recommended` from T12)

## Build
Restyle only; keep the state machine and every auth and checkout call.
1. Dim the screen behind (`overlay`) and slide the sheet up with a small overshoot (spring; fade with Reduce Motion). Sheet: `surface`, top radius 32, a grab handle.
2. Step dots at the top: "1 Account" and "2 Plan" (active dot `violet`, done dot `accent` with a check).
3. Step 1 "Save your plan" / "Create your account to keep it. Takes 10 seconds.": the existing Apple, Google and email buttons, restyled as chunky secondary buttons (Apple black, Google white with the existing logo, email `violetTint`). Under them: "I already have an account" → switches the sheet to "Welcome back" / "Log in and we’ll merge this plan into your account." with the sign-in form, and "New here? Create an account" to switch back.
4. Step 2 "Pick your plan" / "Your plan is ready behind this. Pick how much help you want.": `usePlanPicker({ placement: 'account_modal', recommended })` in a compact layout (cards stacked, the badge, no advice card), footer "Continue with <Plan> · <price>" and the existing secondary "See my plan first".
5. Toasts already fired by the flow ("Account created", "Your plan is saved.") use the new styles automatically.

## Tests
- `accountModal.test.ts` keeps passing unchanged (the logic must not change).
- E2E `account-modal.spec.ts` and `account-modal-plan.spec.ts` pass; update selectors only.

## Done when
- [ ] Matches the sheet in `OnbBuild.jpg` for a new user and for "Welcome back".
- [ ] Closes #354.
