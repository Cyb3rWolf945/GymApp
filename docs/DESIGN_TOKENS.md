# Design tokens

Generated from `apps/mobile/src/theme/tokens.ts` (the single source: no colour literals exist in `app/` or `src/`, a unit test fails on them). Dark is the default look; light keeps the neon identity and adds structure (grey page, white cards with a shadow, outlines at 3:1).

Rules of thumb:
- **Fill** (button, selected, progress): `accent` with `onAccent` on it.
- **Text, links, icons on a surface**: `accentText` (`Text tone="accent"` and `Icon tone="accent"` already use it).
- **Selected card or chip outline**: `accentBorder` over `accentSubtle`.
- **Charts and graphics**: `chart[0..4]`; **body map**: `heat`.
- **Controls** outline with `border`; **separators** with `divider`; **keyboard focus** with `focusRing`.
- Brand marks (the Fuelift logo and the sign-in providers' official marks) are fixed in `brandAssets`, outside the theme.

| Token | Use | Dark | Light |
|---|---|---|---|
| `background` | The page behind everything (a soft cool grey in light). | `#0F1117` | `#EBEEF4` |
| `surface` | Cards, sheets, the tab bar (white in light). | `#181B25` | `#FFFFFF` |
| `surfaceAlt` | Raised cards, chips and inputs at rest, the secondary button. | `#212535` | `#F5F7FB` |
| `border` | Outlines of controls (inputs, chips, toggles). Light: at least 3:1 on the page and cards. | `#343A4F` | `#7B8195` |
| `divider` | Non-interactive separators: list rows, card edges, chart grid. | `#272B3B` | `#E0E4EC` |
| `text` | Body text and headings. | `#F2F4FA` | `#12151F` |
| `muted` | Secondary text. | `#A9AFC4` | `#515769` |
| `accent` | Brand fill: primary button, selected chip, progress, slider. Neon lime in both themes. Not for text on a surface. | `#BFF24A` | `#BDF03F` |
| `onAccent` | Text and icons on `accent` (7:1 or better). | `#0F1117` | `#0B0D14` |
| `accentText` | Brand colour as text, links and icons on a surface (the same lime in dark, a deep green in light). | `#BFF24A` | `#3F6212` |
| `accentSubtle` | Tinted background of a selected card or state. | `#2C3529` | `#EEF9D0` |
| `accentBorder` | Outline of a selected card, chip or state (3:1 on the page and cards). | `#BFF24A` | `#5E8F0A` |
| `accentGlow` | The halo under the main button. | `rgba(191,242,74,0.2)` | `rgba(189,240,63,0.4)` |
| `accent2` | Secondary accent (violet): highlights next to the brand colour, never a second primary. | `#A79BF5` | `#6552E0` |
| `onAccent2` | Text on `accent2`. | `#0F1117` | `#FFFFFF` |
| `danger` | Errors and destructive actions (text 4.5:1 on every surface). | `#F58A8A` | `#B91C1C` |
| `onDanger` | Text on a `danger` fill. | `#0F1117` | `#FFFFFF` |
| `success` | Success text and marks. | `#58D68D` | `#166534` |
| `onSuccess` | Text on a `success` fill. | `#0F1117` | `#FFFFFF` |
| `warning` | Warnings. | `#F5B861` | `#92400E` |
| `onWarning` | Text on a `warning` fill. | `#0F1117` | `#FFFFFF` |
| `info` | Neutral information. | `#82B8F5` | `#1D4ED8` |
| `onInfo` | Text on an `info` fill. | `#0F1117` | `#FFFFFF` |
| `focusRing` | Keyboard focus outline (3:1 on the page and cards). | `#BFF24A` | `#3F6212` |
| `overlay` | The dim layer behind sheets and dialogs. | `rgba(0,0,0,0.6)` | `rgba(0,0,0,0.4)` |
| `skeleton` | Loading blocks: `base` at rest and the `highlight` that sweeps over it. | `{base:#212535,highlight:#2E3347}` | `{base:#E4E8F0,highlight:#F5F7FB}` |
| `shadow` | Shadow colour and opacity per level (`sm`, `md`, `lg`). | `{color:#000000,sm:{},md:{},lg:{}}` | `{color:#0B0D14,sm:{},md:{},lg:{}}` |
| `groupedBackground` | iOS "grouped background": the page behind grouped lists. Same colour as `background`. | `#0F1117` | `#EBEEF4` |
| `secondaryGroupedBackground` | iOS "secondary grouped background": rows and cards on a grouped page. Same as `surface`. | `#181B25` | `#FFFFFF` |
| `separator` | Hairline between rows: translucent, drawn `HAIRLINE` (a device pixel) thick. | `rgba(235,238,250,0.16)` | `rgba(60,64,80,0.22)` |
| `label` / `secondaryLabel` / `tertiaryLabel` | The three text levels. Primary and secondary are `text` and `muted`; tertiary (placeholders, disabled hints) is 3:1 on every surface. | `#F2F4FA` / `#A9AFC4` / `#868CA3` | `#12151F` / `#515769` / `#6B7183` |
| `tint` | The app tint (Fuelift's accent as text and icon colour): links, bar buttons, the selected tab. Same as `accentText`. | `#BFF24A` | `#3F6212` |
| `systemRed` / `systemGreen` / `systemOrange` | iOS system colours for states: errors, success, warnings. Same as `danger`, `success`, `warning`. | `#F58A8A` / `#58D68D` / `#F5B861` | `#B91C1C` / `#166534` / `#92400E` |
| `chart` | Five chart series colours, 3:1 on a card; the first is the brand. | `[#BFF24A,#A79BF5,#62DDB4,#F5B861,#F58A8A]` | `[#4D7C0F,#6552E0,#0F766E,#B45309,#B91C1C]` |
| `heat` | Body map ramp from "not trained" to "very high volume", ordered by brightness. | `[#2A2E3E,#6F8C3E,#8FB843,#B0DC4A,#F59A52]` | `[#DCE0E9,#C9E586,#A4D12F,#5F9A14,#C2410C]` |
| `gradient` | Two-stop gradients: `brand` (lime to mint), `card`, `glow`. Decoration only. | `{brand:[#BFF24A,#62DDB4],card:[#1E212C,#181B25],glow:[rgba(167,155,245,0.2),rgba(15,17,23,0)]}` | `{brand:[#BDF03F,#62DDB4],card:[#FFFFFF,#F8F9FC],glow:[rgba(101,82,224,0.1),rgba(238,241,246,0)]}` |

## Type scale (iOS text styles)

One scale on every platform: the same sizes, line heights, weights and tracking. **iOS draws the system font** (San Francisco, through `System`) with real font weights. **Android and the web draw Inter**, one file per weight (`Inter_400Regular` to `Inter_700Bold`; custom fonts need a family per weight, so there is no `fontWeight` there). We do not ship Apple's SF fonts (licence). Text follows the person's font size setting (Dynamic Type / font scaling) on phones, capped at `MAX_FONT_SCALE` (1.6) so layouts hold.

| Style | Size / line | Weight | Tracking | Used by (legacy name) |
|---|---|---|---|---|
| `largeTitle` | 34 / 41 | Bold | +0.37 | `display` |
| `title1` | 28 / 34 | Bold | +0.36 | |
| `title2` | 22 / 28 | Bold | +0.35 | `title` |
| `title3` | 20 / 25 | Semibold | +0.38 | `heading` |
| `headline` | 17 / 22 | Semibold | -0.41 | `bodyStrong` |
| `body` | 17 / 22 | Regular | -0.41 | `body` |
| `callout` | 16 / 21 | Regular | -0.32 | |
| `subheadline` | 15 / 20 | Regular | -0.24 | `small` |
| `footnote` | 13 / 18 | Regular | -0.08 | |
| `caption1` | 12 / 16 | Regular | 0 | `caption` |
| `caption2` | 11 / 13 | Regular | +0.07 | |

`<Text variant="…">` takes either the iOS names or the legacy names (the legacy names map onto the iOS styles, so every existing screen uses the scale). Space Grotesk is no longer used for text; it stays loaded only for the tab labels' fallback and the share image.

## Icons

One `Icon` component, one weight. **iOS draws SF Symbols** (`expo-symbols`, regular weight); **Android and the web draw the matching Ionicons** (outline when idle, filled when active). Screens name icons with the Ionicons name; `src/ui/iconMap.ts` gives the SF Symbol for each. A name without an entry falls back to the Ionicons glyph on iOS, and a unit test fails when a screen uses a name that is not in the table (add the SF Symbol when you add an icon).

## Materials, radii and separators

- **Materials** (`materials`, `<Material thickness="thin|regular|thick">`, `MaterialLayers` for surfaces with their own layout): a translucent tint over a blur, `backdrop-filter` on the web and `expo-blur` on phones (a plain translucent tint where a platform cannot blur). The floating tab bar and bottom sheets use the thick material. Text on a material keeps 4.5:1 (tested).
- **Corner radii** like iOS: `sm` 10, `md` 12 (cards and fields), `lg` 16 (sheets and large cards), `xl` 24, `pill`.
- **Separators**: hairlines (`HAIRLINE` = `StyleSheet.hairlineWidth`, `<Separator>`) in the `separator` colour. List rows use them.

## Navigation (iOS look, part 2)

- **Tab bar (phones):** docked to the bottom edge, full width, a thick material with a hairline on top (`src/nav/TabBar.tsx`). Icon (24) over a small label (11), the tint colour on the active tab with the filled icon, and badge support (`tabBarBadge`: a number, `99+` above 99, or a dot). It does not hide while scrolling and content scrolls under it. The round action (start or resume workout, log weight) floats above the bar at the right. From 600 px wide the tabs are a left sidebar in the iOS sidebar style (grouped surface, selected row tinted).
- **Large titles:** `PageHeader` is the large title. Once the page has scrolled past it (`LARGE_TITLE_COLLAPSE_AT`), a small centred title fades in: in a translucent bar at the top on tab pages, and between Back and Home in the back bar on other screens. Built once in `Screen`, the same on iOS, Android and the web.
- **Back:** a chevron and the **previous screen's title** ("‹ Settings") in the tint colour at the top left (`NavHeader`), Home at the right. The label is the small title the previous screen showed (kept by `nav/navTrail.ts`, rules in `nav/navHistory.ts`); like iOS it falls back to "Back" when the title is longer than `BACK_LABEL_MAX` (14) characters or when the screen was opened by a link with nothing before it. On the web, going forward slides the new screen in from the right and **going back brings it in from the left** (`ScreenTransition`, `transitionOffset(kind, reduced, direction)`); phones use the native stack transitions. **Swipe from the left edge to go back:** native on iOS (the stack's own gesture), and on the web for touch (`EdgeSwipeBack`: starts within 20 px of the left edge, at least 72 px to the right, clearly horizontal). Android uses the system back gesture.
- **Sheets:** a grabber (36 × 5), medium and large detents, drag down to close, on a thick material. **Action sheets / context menus:** `ContextMenu` (see Motion and haptics).
- **Lists:** `ListSection grouped` is the iOS inset grouped list: a small uppercase section header over one rounded card (grouped surface, no outline) with hairlines inset from the left, after the icon.

_Contrast is enforced by `src/theme/theme.test.ts` for both schemes._

## Controls (iOS look, part 3)
- **Button** (`ui/Button`): `primary` (filled accent), `tinted` (accent-subtle fill, accent text), `secondary` (grey fill, no border), `ghost` (plain accent text), `danger` (filled red). Sizes in `BUTTON_SIZES`: small 34, medium 44 (capsule), large 52. Pressed = opacity `PRESSED_OPACITY` (0.7), hit slop `BUTTON_HIT_SLOP`. Only the large primary button glows.
- **Switch** (`ui/Switch`): native `Switch` on iOS; a 51×31 animated switch with `role="switch"` on Android/web. Off track is `SWITCH_OFF_MIX` between background and secondary label (≥3:1 in both schemes).
- **SegmentedControl**: grey rounded track, raised thumb (`elevation.low`), no border.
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
- **Press feedback**: rows highlight with `surfaceAlt` and spring in slightly; buttons and cards scale to `pressScale`/dim.
- **Pull to refresh**: `Screen onRefresh` shows the native refresh control (Today, Plan, Nutrition, Progress, Shopping list, Food log). The web has no pull gesture, so it shows nothing there.
- **Context menu**: `ListItem menu={[…]}` opens a sheet with the row as its preview on long-press (right-click on web), also exposed as accessibility actions. Used on food log rows, plan exercises and meals, history sessions and today's exercises.
- Reduced motion: no springs, haptics or list animation; sheets fade.
