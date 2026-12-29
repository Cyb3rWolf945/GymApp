# T07 · Coach picker in Settings

| | |
|---|---|
| Issue | #350 (this task closes it) |
| Depends on | T03, T05, T06 (merged first) |
| Branch | `teamc/350-t07-coach-picker` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Settings → Coach becomes the mascot picker, and the Settings list shows your coach.

## Read first
- Picture: `screens/each/OnbCoach.jpg` (the same picker is used in onboarding, T14)
- Prototype: `prototype/OnbCoach.html` (layout, sizes, colours, copy)
- `app/(app)/settings/coach.tsx` (today: chips for calm/direct/hype), `app/(app)/(tabs)/settings.tsx` (the row that opens it)
- `src/coach/useCoach.ts` (T06), `src/ui/Mascot.tsx`

## Build
1. `src/coach/CoachPicker.tsx` (reused by onboarding in T14), props `{ value: MascotKind; onChange: (k: MascotKind) => void }`:
   - **Stage card**: white card (`surface`, radius 28, 6 px `cardShadow`), the big mascot (150 px) in the middle with `bob`, and a speech bubble under it with the picked mascot's `line` (Nunito 800, 16). When the pick changes, the mascot shows `cheer` for 900 ms, then back to `happy`.
   - **Grid** of 4 cards in 2 columns (gap 12): each card has the mascot at 64 px, the name (Nunito 900, 17), and the tag as a small pill. Selected card: `violetTint` fill, 2.5 px `violet` border, a lime check badge in the top-right corner (22 px circle, `accent`, check icon `onAccent`). Cards are radio buttons: `accessibilityRole="radio"`, `accessibilityState={{ checked }}`.
2. `app/(app)/settings/coach.tsx`: page header "Your coach", then `CoachPicker`. On change call `setKind`; on success show the toast `coach.saved` (existing string), on failure show the existing error text.
3. Settings list row (`app/(app)/(tabs)/settings.tsx` or wherever the Coach row is): leading = the user's mascot at 36 px in place of the icon, title `coach.yourCoach(name)`, trailing "Change". Same route as before.

## Tests
- E2E: update `apps/e2e/tests/coach-style.spec.ts`: open Settings → Coach, pick Iron, expect the toast and that the Settings row reads "Your coach: Iron". Keep the existing assertions about the saved style (Iron = `direct`).

## Done when
- [ ] The picker matches `OnbCoach.jpg` (minus the onboarding header) in light and dark.
- [ ] Picking a mascot saves the matching style, and the Settings row shows it.
- [ ] Closes #350.
