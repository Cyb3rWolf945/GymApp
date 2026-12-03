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
| `chart` | Five chart series colours, 3:1 on a card; the first is the brand. | `[#BFF24A,#A79BF5,#62DDB4,#F5B861,#F58A8A]` | `[#4D7C0F,#6552E0,#0F766E,#B45309,#B91C1C]` |
| `heat` | Body map ramp from "not trained" to "very high volume", ordered by brightness. | `[#2A2E3E,#6F8C3E,#8FB843,#B0DC4A,#F59A52]` | `[#DCE0E9,#C9E586,#A4D12F,#5F9A14,#C2410C]` |
| `gradient` | Two-stop gradients: `brand` (lime to mint), `card`, `glow`. Decoration only. | `{brand:[#BFF24A,#62DDB4],card:[#1E212C,#181B25],glow:[rgba(167,155,245,0.2),rgba(15,17,23,0)]}` | `{brand:[#BDF03F,#62DDB4],card:[#FFFFFF,#F8F9FC],glow:[rgba(101,82,224,0.1),rgba(238,241,246,0)]}` |

_Contrast is enforced by `src/theme/theme.test.ts` for both schemes._
