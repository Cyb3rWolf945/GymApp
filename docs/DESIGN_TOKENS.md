# Design tokens

The design is **[docs/DESIGN.md](DESIGN.md)** (playful coach): its §2 has the colour table, the font, the type sizes, the shapes and the press behaviour. The values live in `apps/mobile/src/theme/tokens.ts` (the single source: no colour literals exist in `app/` or `src/`, a unit test fails on them), so this page no longer copies them. Light is the default; dark is a full theme.

How the app's token names map onto the design:
- `page` = `background`, `card` = `surface`, `ink` = `text`, `lime` = `accent`. `cardShadow` is the solid drop under cards (`solidShadow`, `DEPTH`).
- **Lime fill** (`accent`, with `onAccent`): the one main action of a screen. A second primary button on a screen or sheet is reported in development (`ui/primaryAction.tsx`); use `secondary` (white) or `tinted` (soft violet).
- **Text, links, icons on a surface:** `accentText` (violet in light, lime in dark). `accent2` is violet as text in both.
- **Selected** chips, cards and switches are violet (`violet`, `violetTint`).
- **White on coral or sky** is never readable: use `coralStrong` / `skyStrong` under white text.
- **Charts:** `chart[0..4]`; **body map:** `heat`. Brand marks (logo, sign-in providers) are fixed in `brandAssets`.

## Type

Nunito on every platform, loaded with `expo-font`, one file per weight (900 titles and numbers, 800 labels, 700 body), so there is no `fontWeight`. Sizes are in `TEXT_STYLES`: titles 24 to 32, body 14 to 15, captions 11 to 12. Font scaling stays on, capped at `MAX_FONT_SCALE` (1.6).

## Icons

One `Icon` component, one weight. **iOS draws SF Symbols** (`expo-symbols`, regular weight); **Android and the web draw the matching Ionicons** (outline when idle, filled when active). Screens name icons with the Ionicons name; `src/ui/iconMap.ts` gives the SF Symbol for each. A name without an entry falls back to the Ionicons glyph on iOS, and a unit test fails when a screen uses a name that is not in the table (add the SF Symbol when you add an icon).

## Materials, radii and separators

- **Materials** (`materials`, `<Material thickness="thin|regular|thick">`, `MaterialLayers` for surfaces with their own layout): a translucent tint over a blur, `backdrop-filter` on the web and `expo-blur` on phones (a plain translucent tint where a platform cannot blur). The floating tab bar and bottom sheets use the thick material. Text on a material keeps 4.5:1 (tested).
- **Corner radii:** `sm` 14, `md` 16 (buttons and fields), `lg` 22 (cards), `xl` 28 (heroes and sheets), `pill`.
- **Separators**: hairlines (`HAIRLINE` = `StyleSheet.hairlineWidth`, `<Separator>`) in the `separator` colour. List rows use them.

## Navigation (iOS look, part 2)

- **Tab bar (phones):** docked to the bottom edge, full width, a thick material with a hairline on top (`src/nav/TabBar.tsx`). Icon (24) over a small label (11), the tint colour on the active tab with the filled icon, and badge support (`tabBarBadge`: a number, `99+` above 99, or a dot). It does not hide while scrolling and content scrolls under it. The round action (start or resume workout, log weight) floats above the bar at the right. From 600 px wide the tabs are a left sidebar in the iOS sidebar style (grouped surface, selected row tinted).
- **Large titles:** `PageHeader` is the large title. Once the page has scrolled past it (`LARGE_TITLE_COLLAPSE_AT`), a small centred title fades in: in a translucent bar at the top on tab pages, and between Back and Home in the back bar on other screens. Built once in `Screen`, the same on iOS, Android and the web.
- **Back:** a chevron and the **previous screen's title** ("‹ Settings") in the tint colour at the top left (`NavHeader`), Home at the right. The label is the small title the previous screen showed (kept by `nav/navTrail.ts`, rules in `nav/navHistory.ts`); like iOS it falls back to "Back" when the title is longer than `BACK_LABEL_MAX` (14) characters or when the screen was opened by a link with nothing before it. On the web, going forward slides the new screen in from the right and **going back brings it in from the left** (`ScreenTransition`, `transitionOffset(kind, reduced, direction)`); phones use the native stack transitions. **Swipe from the left edge to go back:** native on iOS (the stack's own gesture), and on the web for touch (`EdgeSwipeBack`: starts within 20 px of the left edge, at least 72 px to the right, clearly horizontal). Android uses the system back gesture.
- **Sheets:** a grabber (36 × 5), medium and large detents, drag down to close, on a thick material. **Action sheets / context menus:** `ContextMenu` (see Motion and haptics).
- **Lists:** `ListSection grouped` is the iOS inset grouped list: a small uppercase section header over one rounded card (grouped surface, no outline) with hairlines inset from the left, after the icon.

_Contrast is enforced by `src/theme/theme.test.ts` for both schemes._

## Controls (iOS look, part 3)
- **Button** (`ui/Button`): `primary` (lime), `secondary` (white), `tinted` (soft violet), `ghost` (plain text), `danger` (filled red). Sizes in `BUTTON_SIZES`: small 34, medium 44 (capsule), large 52.
- **Chunky press** (`useChunkyPress`): buttons, chips, choice cards and stepper buttons sit on a solid shadow (`DEPTH`) and sink by its height in `motion.press` (80 ms) with a light haptic. With reduced motion nothing moves.
- **Switch** (`ui/Switch`): native `Switch` on iOS; a 51×31 animated switch with `role="switch"` on Android/web. Off track is `SWITCH_OFF_MIX` between background and secondary label (≥3:1 in both schemes).
- **SegmentedControl**: rounded track, card-coloured thumb on a solid shadow, the chosen label in violet.
- **SearchField** (`ui/SearchField`): magnifier, rounded grey fill, clear button (`common.clearText`) once there is text.
- **WheelPicker** (`ui/WheelPicker`): scroll-snap wheel, rows 44 high, 5 visible (`rows={3}` compact); arrow keys on web (fast key presses step from the row last chosen), adjustable for screen readers.
- **WheelField** (`ui/WheelField`): a labelled wheel for a number (`min`, `max`, `step`, `format`); the drop-in for the old slider. Used for age, height, weight, target and lifts in the quiz. A stored value off the wheel's grid shows its nearest row (`nearestWheelValue`).
- **Stepper `wheel`**: the − / + buttons stay for one-handed nudges mid-workout; tapping the number opens a sheet with a wheel and Done. On the workout weight and reps, set/rep edits and the check-in workout count.
- **TextField**: rounded grey fill, no outline, a tint ring on focus, the system clear button on iOS while editing (single line).
- **ListRow / ListSection**: `subtitle`, `iconTone` (accent, red, green, orange, blue: filled square with a light glyph), and `footer` text under a section.

## Motion and haptics (iOS look, part 4)
- **Web push/pop** (`ScreenTransition`) settles with the `push` spring (no overshoot) instead of a timed curve; phones use the native stack spring.
- **Toast haptics**: an error toast gives the error notification haptic and a warning toast the warning one (`toastFeedback`); plain and success toasts are silent because the action already gave its own feedback.
- **Springs** (`motion.springs`): `sheet` (settling after a drag), `push` (toast arriving), `selection` (the segmented thumb), `list` (rows). Each is lightly under-damped (damping ratio 0.8 to 1.1, tested). Press feedback keeps `motion.spring`. List inserts/removals use `animateListChange` (`LayoutAnimation` spring on phones; instant on web and with reduced motion).
- **Haptics** (`useFeedback`): `selection` (segmented control), `switched` (switch on Android), `long_press` (context menu), `success` / `warning` / `error`, plus the earlier `choice`, `set_logged`, `pr`, `plan_ready`. Mapped to the iOS feedback types in `hapticFor`; none on web or with reduced motion.
- **Press feedback**: rows highlight with `surfaceAlt` and spring in slightly; buttons, chips and choice cards use the chunky press above.
- **Pull to refresh**: `Screen onRefresh` shows the native refresh control (Today, Plan, Nutrition, Progress, Shopping list, Food log). The web has no pull gesture, so it shows nothing there.
- **Context menu**: `ListItem menu={[…]}` opens a sheet with the row as its preview on long-press (right-click on web), also exposed as accessibility actions. Used on food log rows, plan exercises and meals, history sessions and today's exercises.
- Reduced motion: no springs, haptics or list animation; sheets fade.
