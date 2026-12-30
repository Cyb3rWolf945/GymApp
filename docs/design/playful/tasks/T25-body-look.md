# T25 · 3D body look and controls

| | |
|---|---|
| Issue | #359 (this task closes it) |
| Depends on | T03 (merged first) |
| Branch | `teamc/359-t25-body-look` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The body screen gets the playful look and the controls from the design: Now / Goal, This week heat, turn and spin.

## Read first
- `docs/BODY_MODEL.md` (the model; do not change its maths), `docs/DESIGN.md` §4 (3D body)
- Pictures: `screens/each/Body.jpg`, `screens/each/BodyFig.jpg` and `assets/body/*.svg` (front, back, side, female, goal outline), `assets/plates-body-sheet.png`
- Prototype: `prototype/Body.html`, `prototype/BodyFig.html`
- `src/progress/Body3D.tsx`, `Body3D.web.tsx`, `BodyHero.tsx`, `heat.ts`, `body3dTypes.ts`, and the screen that shows them (`grep -rn "BodyHero" app`)

## Build
1. Colours: the body uses the violet tones of `BodyFig` in light (skin `#E4DEFF`, shade `#B9ADF5`, edge `#9C8DF0`) and in dark (`#3A3466`, `#2A2552`, `#8E7BFF`); heat uses `coral` (worked a lot) and `sun` (some). Put them in `tokens.ts` as `body: { skin, shade, edge }` per scheme.
2. **Now / Goal** segmented control: Goal draws the goal body as a dashed lime (`accent`, 3 px, dash 6 4) outline over the current body (`assets/body/goal-outline.svg` shows the look). On the 3D view, use a second mesh with a lime wireframe or edge material at 60 % opacity; if that is too heavy, a 2D outline overlay is fine.
3. **This week** segmented control: Push / Legs / Both / Off, mapping onto the existing heat data (Off hides heat). Legend under it: coral dot "Worked a lot", sun dot "Some", dashed lime "Goal".
4. Controls: "⟲ 45°" and "45° ⟳" round buttons and a **Spin 360°** pill (one full turn in 2.4 s). No spin with Reduce Motion (the button jumps to the back view and returns on a second tap). Keep drag-to-rotate if it exists.
5. Stage card: `surface`, radius 28, a soft `violetTint` floor ellipse.

## Tests
A pure `nextAngle(angle, action)` (±45, spin) with tests; colour tokens in `theme.test.ts`.

## Done when
- [ ] Matches `Body.jpg`. `apps/e2e/tests/body-3d.spec.ts` passes.
- [ ] Closes #359.
