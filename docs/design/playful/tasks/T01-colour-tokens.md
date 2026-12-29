# T01 · Playful colour tokens and light by default

| | |
|---|---|
| Issue | #349 |
| Depends on | nothing (merged first) |
| Branch | `teamc/349-t01-colour-tokens` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Swap the app's colours for the playful palette in light and dark, and make light the default. No layout changes in this task: every screen just picks up the new colours through the existing roles.

## Read first
- `docs/DESIGN.md` §2 (token table)
- `docs/design/playful/screens/each/Main.jpg` (light) and `MainDark.jpg` (dark)
- `src/theme/tokens.ts` (the `Palette` interface and `palettes`), `src/theme/preference.ts`, `src/theme/theme.test.ts`, `src/theme/preference.test.ts`

## What exists
`palettes.dark` and `palettes.light` in `src/theme/tokens.ts` fill about 45 roles (`background`, `surface`, `accent`, `accent2`, iOS roles, `chart`, `heat`, `gradient`). Dark is the default when the OS gives no answer (`resolveScheme` in `preference.ts`).

## Build
1. Add these roles to `Palette` (with a one-line doc comment each) and fill them in both palettes:

   | Role | Light | Dark |
   |---|---|---|
   | `cardShadow` | `#E6E1FA` | `#0B0A18` |
   | `track` | `#E3DEF7` | `#34304F` |
   | `accentShadow` (under lime buttons) | `#8FBF12` | `#8FBF12` |
   | `violet` | `#6A4DF4` | `#6A4DF4` |
   | `violetDeep` | `#4B32C9` | `#4B32C9` |
   | `violetTint` | `#ECE8FF` | `#332B6B` |
   | `violetTintShadow` | `#D3CBFA` | `#0B0A18` |
   | `onVioletTint` (text on the tint) | `#4B32C9` | `#D6CEFF` |
   | `header` (violet header cards) | `#6A4DF4` | `#2A2160` |
   | `coral` / `coralDeep` / `coralTint` | `#FF7A59` / `#D9532F` / `#FFE9E2` | `#FF7A59` / `#D9532F` / `#4A2A24` |
   | `teal` / `tealDeep` / `tealTint` / `onTealTint` | `#17B897` / `#0E8E74` / `#DDF7EF` / `#0B2E27` | `#17B897` / `#0E8E74` / `#0F5C4C` / `#DDF7EF` |
   | `sky` / `skyDeep` / `skyTint` | `#3B9BFF` / `#1F6FD1` / `#E2F0FF` | `#3B9BFF` / `#1F6FD1` / `#1E3550` |
   | `sun` / `sunDeep` / `sunTint` / `onSunTint` | `#FFB830` / `#D68E00` / `#FFF2D6` / `#8A5300` | same as light, `sunTint` `#4A3A1A`, `onSunTint` `#FFD28A` |
   | `missed` (object) | `{ border: '#FFC9BD', tile: '#FFE1DC', title: '#9A1F14', stripe: '#FF9C80' }` | `{ border: '#7A2E24', tile: '#3A2028', title: '#FFB3A1', stripe: '#FF9C80' }` |

2. Remap the existing roles (keep every name):

   | Role | Light | Dark |
   |---|---|---|
   | `background`, `groupedBackground` | `#F5F3FF` | `#141226` |
   | `surface`, `secondaryGroupedBackground` | `#FFFFFF` | `#221F3A` |
   | `surfaceAlt` | `#ECE8FF` | `#2A2745` |
   | `text`, `label` | `#1D1A33` | `#F3F1FF` |
   | `muted`, `secondaryLabel` | `#5E5A78` | `#B9B4D6` |
   | `tertiaryLabel` | `#7A7694` | `#8F8AB0` |
   | `border` | `#8C88A6` | `#6F6A92` |
   | `divider` | `#E3DEF7` | `#34304F` |
   | `accent` | `#C6F432` | `#C6F432` |
   | `onAccent` | `#1D1A33` | `#1D1A33` |
   | `accentText`, `tint` | `#4B32C9` (violet as text in light; lime fails on white) | `#C6F432` |
   | `accentSubtle` | `#ECE8FF` | `#332B6B` |
   | `accentBorder`, `focusRing` | `#6A4DF4` | `#C6F432` |
   | `accentGlow` | `''` (no halo: depth is the solid shadow) | `''` |
   | `accent2` / `onAccent2` | `#6A4DF4` / `#FFFFFF` | `#8E7BFF` / `#141226` |
   | `danger`, `systemRed` / `onDanger` | `#D92D20` / `#FFFFFF` | `#FF8A80` / `#141226` |
   | `success`, `systemGreen` / `onSuccess` | `#0E8E74` / `#FFFFFF` | `#4FD8B5` / `#141226` |
   | `warning`, `systemOrange` / `onWarning` | `#D68E00` / `#1D1A33` | `#FFB830` / `#141226` |
   | `info` / `onInfo` | `#1F6FD1` / `#FFFFFF` | `#7DBBFF` / `#141226` |
   | `overlay` | `rgba(29,26,51,0.45)` | `rgba(0,0,0,0.6)` |
   | `skeleton` | `{ base: '#ECE8FF', highlight: '#F5F3FF' }` | `{ base: '#2A2745', highlight: '#34304F' }` |
   | `chart` | `['#6A4DF4', '#17B897', '#FF7A59', '#FFB830', '#3B9BFF']` | `['#C6F432', '#8E7BFF', '#4FD8B5', '#FFB830', '#FF8A80']` |
   | `gradient.brand` | `['#C6F432', '#17B897']` | same |
   | `gradient.card` | `['#FFFFFF', '#FFFFFF']` | `['#221F3A', '#221F3A']` |
   | `gradient.glow` | `['rgba(106,77,244,0.12)', 'rgba(245,243,255,0)']` | `['rgba(142,123,255,0.18)', 'rgba(20,18,38,0)']` |

   Leave `heat`, `shadow` and `separator` as they are unless a contrast test fails; then pick the nearest value that passes and say so in the PR.
3. `resolveScheme`: when the preference is `system` and the OS says nothing, return `'light'`. Update the comment. The `ThemeContext` default in `src/theme/index.tsx` becomes `createTheme('light', OS)`, and `ThemeProvider`'s default `scheme` becomes `'light'`.
4. `docs/DESIGN_TOKENS.md`: add at the top "The visual identity is now in `docs/DESIGN.md` (playful coach). This file keeps the behaviour rules." Update the colour tables in it to the new values.

## Tests
- `theme.test.ts`: the existing contrast checks must pass with the new values. Add: `text` on `background` and on `surface` ≥ 4.5 (both schemes); `onAccent` on `accent` ≥ 4.5; `onVioletTint` on `violetTint` ≥ 4.5; `onTealTint` on `tealTint` ≥ 4.5; `onSunTint` on `sunTint` ≥ 4.5; `missed.title` on `missed.tile` ≥ 4.5; white on `coralDeep` and on `skyDeep` ≥ 4.5; and a test that **white on `coral` and white on `sky` is below 4.5** (documents the rule: use the deep shade).
- `preference.test.ts`: `resolveScheme('system', null)` is `'light'`.

## Done when
- [ ] All roles above exist with these values, and every test passes.
- [ ] The web export shows the lilac page `#F5F3FF` with white cards in light, and `#141226` with `#221F3A` cards in dark.
- [ ] `DESIGN_TOKENS.md` updated.

## Don't
Change any component or screen file. Fonts, shadows and shapes are T02 and T03.
