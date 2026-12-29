# T15 · Onboarding: Where you train with a live exercise count, and the live body

| | |
|---|---|
| Issue | #353 (this task closes it) |
| Depends on | T13 (merged first) |
| Branch | `teamc/353-t15-where-you-train` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The equipment step becomes "Where you train" with 4 big choices, equipment chips for home, and a live "N exercises I can pick from" counter. The About you step shows the 3D body updating live.

## Read first
- Pictures: `screens/each/OnbGear.jpg`, `OnbBody.jpg`
- Prototype: `prototype/OnbGear.html` (cards, chips, counter, coach lines), `prototype/OnbBody.html`
- `src/onboarding/steps.tsx` (`Equipment`, `Basics`), `src/onboarding/LivePreview.tsx` (existing live preview)
- `packages/shared/src/onboarding/schema.ts` (`EquipmentSchema`: `location` in `gym | home | outdoors`, `equipment` array of `full_gym | basic_gym | dumbbells | barbell | kettlebell | bands | bodyweight`, min 1)
- `packages/shared/src/ai/generate.ts` (`expandEquipment`), `supabase/seed/01_exercises.sql` (150 exercises, each with one `equipment`)

## Build
1. **Counts** (pure, shared): `packages/shared/src/catalog/exerciseCounts.ts`:
   ```ts
   /** How many library exercises need each kind of equipment (from supabase/seed/01_exercises.sql). */
   export const EXERCISE_COUNT_BY_EQUIPMENT = { full_gym: 37, basic_gym: 3, dumbbells: 31, barbell: 20, kettlebell: 8, bands: 10, bodyweight: 41 } as const;
   export function exercisesAvailable(selected: readonly string[]): number // sum over expandEquipment(selected)
   ```
   Test: parse the seed file with `fs` and a regex on `('slug', 'Name', '<equipment>'` and check the constant matches it, so it fails loudly when the library changes. Check: `['full_gym']` → 150, `['bodyweight']` → 41, `['basic_gym']` → 113.
2. **Place cards** (2 × 2 `ChoiceCard`s) mapped onto the existing fields, no schema change:

   | Card | Sub line | Sets `location` | Sets `equipment` |
   |---|---|---|---|
   | Full gym | Machines, racks, cables | `gym` | `['full_gym']` |
   | Basic gym | Free weights, few machines | `gym` | `['basic_gym']` |
   | At home | Pick your equipment | `home` | the chips below, plus `bodyweight` |
   | No equipment | Just your body | `outdoors` | `['bodyweight']` |

   Pre-select from saved answers (`full_gym` → Full gym, etc.). A pure `placeFromAnswers` / `answersFromPlace` pair with tests.
3. **At home chips** (only when At home is picked): Dumbbells, Barbell, Kettlebell, Bands. Title "What do you have at home?", sub "Tap what you own. Even a chair counts." (The prototype also shows Pull-up bar, Bench and Bike; leave them out: the library has no such equipment kind. Note it in the PR.)
4. **Counter card**: dark card (`text` fill in light, `surfaceAlt` in dark), radius 20, a big number (Nunito 900 34, `accent`) that counts up (`useCountUp`) to `exercisesAvailable(equipment)`, and "exercises I can pick from" (white, Nunito 800 14).
5. **Coach bubble** lines (`coachLines.ts` from T13, step `equipment`): Full gym → cheer "A full gym? Let’s use it all." / "Racks, cables and machines in your plan."; Basic gym → happy "Basic gym works great." / "I’ll stick to free weights and a few machines."; At home → happy "Home with <n> kinds of kit." / "Add more kit and I get more options." (when only bodyweight: "Bodyweight only? No problem."); No equipment → happy "Bodyweight only? No problem." / "Push-ups to pistol squats. Zero kit needed."
6. **About you**: show `LivePreview` (the existing body preview) above the fields, updating as sex, height and weight change, if it is not already there. Size 160 px tall on phones.

## Tests
`exerciseCounts.test.ts`, the place mapping tests, the new coach lines. E2E `funnel.spec.ts`: picking At home shows the chips, and the counter shows 41 with no chips.

## Done when
- [ ] Matches `OnbGear.jpg`. Saved answers are the same shape as before.
- [ ] Closes #353.
