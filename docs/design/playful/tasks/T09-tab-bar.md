# T09 · Tab bar with a raised Log button

| | |
|---|---|
| Issue | #351 |
| Depends on | T03 (merged first) |
| Branch | `teamc/351-t09-tab-bar` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The phone tab bar becomes Today, Train, a raised lime **Log** button, Food and Progress. Settings leaves the bar and opens from the avatar on Today (T18).

## Read first
- `docs/DESIGN.md` §4 (Tab bar)
- Pictures: `screens/each/TabBar.jpg`, `screens/each/Main.jpg` (bottom)
- Prototype: `prototype/TabBar.html` (exact sizes, colours, icons; `dark` prop)
- `app/(app)/(tabs)/_layout.tsx` (5 tabs today: `index`, `plan`, `nutrition`, `progress`, `settings`; the side rail from 600 px)
- `src/nav/TabBar.tsx` (custom bar + `Fab`), `src/nav/tabBarLogic.ts` and its test

## Build
1. Tabs in `_layout.tsx`: `index` (Today), `plan` (Train), `nutrition` (Food), `progress` (Progress). `settings` stays a route but leaves the phone bar: `options={{ href: null }}` on compact only. On the side rail (≥ 600 px) keep Settings as the last item.
2. Phone bar (`src/nav/TabBar.tsx`), from `prototype/TabBar.html`:
   - Bar: `surface` (dark `#1E1B33` → use `colors.surface`), top radius 24, `0 -4px 0 colors.cardShadow`, height 72 + safe area. Remove the blur material on the phone bar.
   - Order: Today, Train, **Log**, Food, Progress. Labels always shown (Nunito 800, 11).
   - Active tab: a pill behind icon and label (radius 16, 6 × 12 padding) in its tint, icon filled, label `text`. Tints: Today `violetTint`, Train `coralTint`, Food `tealTint`, Progress `skyTint`. Inactive: icon outline, `muted`.
   - **Log**: 62 px rounded square (radius 20) in `accent`, plus icon (`onAccent`, 30 px), raised so its centre sits on the bar's top edge, with a 4 px ring in the bar colour and a `0 5px 0 accentShadow` drop. Label "Log" under it. `accessibilityLabel="Log something"`. Press sinks (T03 `pressOffset`).
3. Pure helpers in `tabBarLogic.ts`: `TAB_TINTS: Record<'index'|'plan'|'nutrition'|'progress', ColorRole>` and `phoneTabs(routes)` that returns the 4 tabs in order with the Log slot in the middle.
4. What Log does: until T10 lands, it opens what the old `Fab` did (resume / start workout / log weight, `fabKind`). Remove the old floating `Fab` from the bar. Keep `TAB_BAR_INSET` correct for the new height so content is not hidden.
5. Copy: `en.tabs.log = 'Log'`, and rename the tab titles to Today / Train / Food / Progress if they differ.

## Tests
- `tabBarLogic.test.ts`: `phoneTabs` order and the tint map. Update existing tests that expected 5 tabs or the FAB.
- E2E: update `apps/e2e/tests/home-button.spec.ts` (and any test that taps the Settings tab) to open Settings from the Today avatar if T18 has landed, else from the URL `/settings`.

## Done when
- [ ] The phone bar matches `TabBar.jpg` in light and dark; the side rail still works on tablet and desktop.
- [ ] Log starts or resumes a workout or logs weight, like the old button did.
