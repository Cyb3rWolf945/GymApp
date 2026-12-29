# Playful coach design: reference files

The spec is `docs/DESIGN.md`. This folder holds the references it points to.

- `screens/`: close-ups of the prototype, grouped by area. The grey background and file labels are not part of the design.
- `prototype/`: the prototype source, one file per screen. The first line is the screen title; the rest is HTML with inline styles and SVG, and a small `Component` class whose `renderVals()` holds the state, copy and reactions. Port shapes and copy from here.
  - `{{name}}` is a value from `renderVals()`, `<sc-for>` is a loop, `<sc-if>` is a condition, and `<dc-import name="X">` mounts the component in `X.html`.
  - The `@@...@@` markers are build placeholders:

    | Marker | Expands to |
    |---|---|
    | `@@ROOT@@` | the 390×844 page with background `#F5F3FF` and font Nunito |
    | `@@TOAST@@` | the toast at top 48 px |
    | `@@BACK:href\|label\|title@@` | back button and title row |
    | `@@OBHEAD:prev\|pct@@` | onboarding back button and lime progress bar |
    | `@@BUBBLE:kind\|mood\|text\|sub@@` | a 96 px mascot and a white speech bubble |
    | `@@TAB:x@@` | the tab bar with `x` active |

  - Key components: `Mascot.html`, `BodyFig.html`, `FoodPlate.html`, `Toast.html`, `TabBar.html`.

## Tasks
The work is split into one-PR tasks with full specs in `tasks/` (start with `tasks/README.md`). Finished drawings to copy from are in `assets/`.
