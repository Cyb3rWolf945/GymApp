# T04 · Mascot component

| | |
|---|---|
| Issue | #350 |
| Depends on | T01 (merged first) |
| Branch | `teamc/350-t04-mascot-svg` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
One `Mascot` component that draws Kett, Drop, Blaze and Iron in 5 moods, exactly like the reference SVGs.

## Read first
- `docs/DESIGN.md` §3
- `prototype/Mascot.html`: the SVG template at the top, and `renderVals()` in the script. **This is the source of truth for every shape and number.**
- `assets/mascots/*.svg`: the 40 finished drawings (`kett-happy.svg`, `iron-sad-dark.svg`, ...) and `assets/mascots-sheet.png`
- `src/ui/Illustration.tsx` (how the app already draws SVG with `react-native-svg`), `src/ui/index.ts`

## Build
1. `src/ui/mascotLogic.ts`: a pure port of `renderVals()` from `prototype/Mascot.html`:
   ```ts
   export const MASCOT_KINDS = ['kett', 'drop', 'blaze', 'iron'] as const;
   export const MASCOT_MOODS = ['happy', 'cheer', 'think', 'sad', 'sleep'] as const;
   export type MascotKind = (typeof MASCOT_KINDS)[number];
   export type MascotMood = (typeof MASCOT_MOODS)[number];
   export interface MascotGeometry { /* every value renderVals returns that the template uses: armL, armR, hLx, hLy, hRx, hRy, lids, brows, mouth, mFill, tongue, tear, eLx, eRx, eY, pLx, pRx, pY, gLx, gRx, gY, chLx, chRx, chY, open, cheer, sad, sleep, think, feet, deep, ink, glow, rim, shadow, shadowOp, zFill, ironA..ironD, name */ }
   export function mascotGeometry(kind: MascotKind, mood: MascotMood, dark: boolean): MascotGeometry
   export function mascotLabel(kind: MascotKind, mood: MascotMood): string // "Kett, cheering"
   ```
   Copy the maths line by line. Keep the same number formatting (the path strings are built with `join(' ')`), so the strings match the reference SVGs exactly.
2. `src/ui/Mascot.tsx` with `react-native-svg` (`Svg`, `Path`, `Circle`, `Ellipse`, `Rect`, `Text as SvgText`, `G`):
   - Props: `kind: MascotKind`, `mood?: MascotMood` (default `happy`), `size?: number` (default 96, the width; height is `size * 124 / 120`), `dark?: boolean` (default: `useTheme().scheme === 'dark'`), `bob?: boolean` (default true; motion is T05, accept the prop now).
   - `viewBox="0 0 120 124"`, `overflow: visible`. Draw the elements **in the same order** as the template, with the same `sc-if` conditions (kind body parts, dark halo, rim, eyes when `open`, tongue on cheer, tear on sad, sparkles on cheer, "z" on sleep, thought dots on think).
   - SVG text ("20 KG", "z") uses `fontFamily="Nunito_900Black"` on native and `Nunito` on web.
   - `accessible`, `accessibilityRole="image"`, `accessibilityLabel={mascotLabel(kind, mood)}`.
3. Export `Mascot`, `MASCOT_KINDS`, `MASCOT_MOODS` and the types from `src/ui/index.ts`.
4. Add a section to `app/(app)/dev-components.tsx`: a 5 × 4 grid of all kinds and moods at 72 px, then the same grid on a `#141226` background with `dark`.

## Tests
`src/ui/mascotLogic.test.ts`: for every kind × mood × dark (40 cases), read `docs/design/playful/assets/mascots/<kind>-<mood>[-dark].svg` with `fs`, and check that each path string your geometry produces (`armL`, `armR`, `lids`, `brows`, `mouth`, `tongue` when cheer, `tear` when sad, `rim` when dark) appears in that file. Also: `mascotLabel('kett','cheer')` is `"Kett, cheering"`; `open` is false for cheer and sleep.

## Done when
- [ ] The 40-case test passes.
- [ ] The dev screen grid matches `assets/mascots-sheet.png` by eye (light and dark).
- [ ] Screen readers read "Kett, happy" etc.

## Don't
Add animation (T05) or use the mascot in screens (later tasks).
