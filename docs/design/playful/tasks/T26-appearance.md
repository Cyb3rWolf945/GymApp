# T26 · Appearance picker and the dark pass

| | |
|---|---|
| Issue | #365 (this task closes it) |
| Depends on | T05, T19, T23 (merged first) |
| Branch | `teamc/365-t26-appearance` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Settings → Appearance shows three preview cards with the coach, and every redesigned screen is checked in dark.

## Read first
- Pictures: `screens/each/Settings.jpg` (the theme cards), `MainDark.jpg`, `MascotsDark.jpg`
- Prototype: `prototype/Settings.html`, `prototype/MainDark.html`
- `app/(app)/settings/appearance.tsx` (chips today), `src/theme/preference.ts` (`system | dark | light`), `apps/e2e/tests/appearance.spec.ts`

## Build
1. Three cards in a row (radio group): **Light**, **Dark**, **Auto** (= `system`). Each card is a 100 px tall mini preview: a tiny page (`background`), a tiny header bar (`header`), two tiny cards, and the user's mascot (40 px) in that theme (`dark` prop). Auto shows half light, half dark. Selected: 2.5 px `violet` border and a lime check badge. Label under each (Nunito 800 14).
2. On change: apply at once (existing `setPreference`) and show a `coach` toast: "Dark mode on" / "Light mode on" / "Following your phone".
3. **Dark pass**: open every screen changed in T07–T25 with Dark on, and fix any hard-coded colour or contrast problem (use tokens). List the screens you checked in the PR.

## Tests
- E2E `appearance.spec.ts`: pick Dark, the page background is `#141226`; pick Light, `#F5F3FF`.
- Add screenshots for Today, Workout and Plans in both themes to the screenshot suite (`apps/e2e/playwright.shots.config.ts`) if it has a list of screens.

## Done when
- [ ] Appearance matches the theme cards in `Settings.jpg`.
- [ ] Every redesigned screen reads well in dark.
- [ ] Closes #365.
