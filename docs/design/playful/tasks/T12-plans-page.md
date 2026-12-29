# T12 · Plans page with the coach’s advice

| | |
|---|---|
| Issue | #352 (this task closes it) |
| Depends on | T03, T05, T06, T11 (merged first) |
| Branch | `teamc/352-t12-plans-page` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The Plans page shows the coach's recommendation, preselects it and reacts when you pick another plan.

## Read first
- Picture: `screens/each/Paywall.jpg`
- Prototype: `prototype/Paywall.html` (layout, the advice card, the plan cards, copy)
- `app/(app)/paywall.tsx`, `src/billing/PlanPicker.tsx` (`usePlanPicker` returns `body` and `footer`; prices from `plan_prices`; checkout via `startCheckout`), `src/onboarding/OnboardingProvider.tsx` or the profile data (for the answers)

## Build
1. Top of the page: title "Pick your plan", then the **Kett's advice** card: `header` (violet) card, radius 24, the user's mascot (88 px) on the left, on the right "Kett's advice" (use the mascot's name: `<Name>'s advice`, Nunito 900 13, `#D6CEFF`) and the line from `recommendPlan` (Nunito 800 15, white). Under it, "Based on:" and the reason chips (white 15 % fill, white text, radius 12).
2. `usePlanPicker` gets a new optional `recommended?: PaidTier` option:
   - The initial selection is the recommended tier (unless `initial` is given, which wins: Stripe back-navigation).
   - The recommended card shows a lime badge "<Name>'s pick" (Nunito 900 12, `onAccent` on `accent`, radius 10) at its top-right.
   - Only the selected card shows its feature list (expand with `animateListChange`); the others show the name, the one-line summary and the price.
   - When the selection changes, the advice card's mascot mood and line come from `pickLine(recommended, picked)`.
3. The footer button reads "Continue with <Plan> · <price>" (`en.paywall.continueWith(plan, price)`), and under it "Secure payment with Stripe. Cancel anytime in Settings."
4. Use the same picker in the account modal (`placement: 'account_modal'`) with the badge but **without** the advice card.
5. **Do not change** prices, `startCheckout`, entitlements or analytics events; only add the new option and the look.

## Tests
- Unit: the initial-selection rule (`recommended` vs `initial`) as a pure helper with a test.
- E2E: update `apps/e2e/tests/account-modal-plan.spec.ts` / paywall tests if they assumed the old default selection; add an assertion that the "Kett's pick" badge is on Pro for a muscle-goal user.

## Done when
- [ ] Matches `Paywall.jpg`. Checkout opens exactly as before.
- [ ] Closes #352.
