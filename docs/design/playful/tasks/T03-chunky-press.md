# T03 · Chunky press for buttons, cards and chips

| | |
|---|---|
| Issue | #349 (this task closes it) |
| Depends on | T01, T02 (merged first) |
| Branch | `teamc/349-t03-chunky-press` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Give the shared components the chunky, tactile look: solid bottom shadows, no outlines on cards, round corners, and a press that sinks into its shadow.

## Read first
- `docs/DESIGN.md` §1 and §2 (Shape, Press)
- Pictures: `screens/each/Main.jpg`, `Settings.jpg`, `OnbGoal.jpg`
- Prototype: `prototype/Rules.html` (the `.press` rules), `prototype/OnbGoal.html` (choice cards), `prototype/Settings.html`
- `src/ui/Button.tsx`, `src/ui/Card.tsx`, `src/ui/Chip.tsx`, `src/ui/ChoiceCard.tsx`, `src/ui/ListRow.tsx`, `src/ui/SegmentedControl.tsx`, `src/ui/designLogic.ts`, `src/motion/index.tsx` (`usePressSpring`, `useHaptics`)

## Build
1. Pure helper in `src/ui/designLogic.ts`:
   ```ts
   /** The chunky press: resting, the element sits `depth` px above its solid shadow; pressed, it moves down onto it. */
   export function pressOffset(depth: number, pressed: boolean, reduced: boolean): { translateY: number; shadow: number } {
     if (reduced) return { translateY: 0, shadow: depth };
     return pressed ? { translateY: depth, shadow: 0 } : { translateY: 0, shadow: depth };
   }
   export const PRESS_DEPTH = { button: 5, buttonSmall: 3, card: 4, chip: 3 } as const;
   ```
   The solid shadow is drawn as `boxShadow: '0 ${shadow}px 0 ${colour}'` (React Native 0.76+ and web both support `boxShadow`). Animate `translateY` with `Animated.timing` 80 ms (`easing('standard')`).
2. **Button** (`src/ui/Button.tsx`), keep the props and variants:

   | Variant | Fill | Text | Shadow colour | Depth |
   |---|---|---|---|---|
   | `primary` | `colors.accent` | `colors.onAccent` | `colors.accentShadow` | 5 (large), 3 (medium/small) |
   | `tinted` | `colors.violetTint` | `colors.onVioletTint` | `colors.violetTintShadow` | 4 / 3 |
   | `secondary` | `colors.surface` | `colors.text` | `colors.cardShadow` | 4 / 3 |
   | `ghost` | transparent | `colors.tint` | none | 0 |
   | `danger` | `colors.danger` | `colors.onDanger` | `colors.coralDeep` | 4 / 3 |

   Radius 18 (large), 14 (medium, small). Label in Nunito 900 (`fonts.displayBold`), size from `BUTTON_SIZES`. Remove the scale spring and the glow; keep the dimming at `PRESSED_OPACITY` only for `ghost`. Light haptic on press in: `const tap = useHaptics();` then `tap()` (see `src/motion/index.tsx`). Disabled: opacity 0.5, no shadow.
3. **Card**: no `borderWidth`; `borderRadius` 24 (`raised` 28); `boxShadow: 0 4px 0 colors.cardShadow` (`raised`: 6px). Remove the `elevation` blur shadow.
4. **Chip** and **ChoiceCard**: radius 14 (chip) / 20 (choice card); unselected = `surface` with a 3 px `cardShadow` drop; selected = `violetTint` fill, `onVioletTint` text, 2.5 px `violet` border, 3 px `violetTintShadow` drop; press sinks like the button. ChoiceCard icon sits in a 44 px rounded tile (`violetTint` when unselected, `violet` with white icon when selected), like `prototype/OnbGoal.html`.
5. **ListRow**: rows inside a Card, separator `colors.divider`; the leading icon sits in a 36 px rounded tile with a tint colour passed by the caller (default `violetTint`).
6. **SegmentedControl**: track `colors.track`, radius 14; selected segment `surface` with a 3 px `cardShadow` drop and Nunito 800 text.
7. Add `radius.card = 24`, `radius.button = 18` to `radius` in `tokens.ts` (keep the old keys).

## Tests
- `designLogic.test.ts`: `pressOffset` for resting, pressed and reduced motion; `PRESS_DEPTH` values.
- Existing control tests keep passing.

## Done when
- [ ] Buttons, cards, chips, choice cards, rows and segmented controls look like the pictures in light and dark.
- [ ] Pressing a button moves it down onto its shadow in 80 ms, with a light haptic; nothing moves with Reduce Motion.
- [ ] Only one lime (`primary`) button is visible on Today, Settings and each onboarding step. Fix any screen that shows two by switching the lesser one to `secondary`.
- [ ] Closes #349.
