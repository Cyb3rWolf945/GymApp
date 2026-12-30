# T24 · Food plates, scanner tags and the Scan button

| | |
|---|---|
| Issue | #358 (this task closes it) |
| Depends on | T03 (merged first) |
| Branch | `teamc/358-t24-food-plates` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Meals get drawn plates instead of gradient tiles, the scanner shows tags on the plate, and the Scan button fits the food colours.

## Read first
- Pictures: `screens/each/Nutrition.jpg`, `Recipe.jpg`, `Scan.jpg`, `FoodPlate.jpg`, `FoodPlate` drawings in `assets/plates/*.svg` and `assets/plates-body-sheet.png`
- Prototype: `prototype/FoodPlate.html` (the shapes and the seeded scatter), `prototype/Scan.html` (tags), `prototype/Nutrition.html`
- `src/ui/FoodArt.tsx` (`FoodArt({ kind, size })`, `kind` is a `MealKind`: breakfast, lunch, dinner, snack, other), `app/(app)/(tabs)/nutrition.tsx`, `app/(app)/recipe/[slug].tsx`, `app/(app)/scan.tsx`, `packages/shared/src/plan/nutritionArt.ts`

## Build
1. `src/ui/foodPlateLogic.ts`: port `renderVals()` of `prototype/FoodPlate.html` to a pure `plateShapes(dish)` that returns the list of shapes (type, position, size, colour, rotation). Use the same seeded random generator as the prototype so the output is identical. `dishFor(kind: MealKind, name?: string)`: breakfast → `oats`, lunch → `bowl`, dinner → `salmon`, snack → `snack`, other → `bowl`; if the meal name contains "salmon", "fish" → `salmon`, "oat", "porridge", "yogurt" → `oats`.
2. `FoodArt` draws the plate with `react-native-svg` (same viewBox as the prototype), keeping its props, `testID="food-art"` and the accessibility settings. Drop the gradient.
3. Recipe hero: the plate at 220 px on a `tealTint` stage card. Meal rows: 56 px plates.
4. Scan result: the plate (or the photo when there is one) in a camera frame (4 lime corner brackets), and a tag per detected item ("Chicken · 150 g"): white pill, 2 px `teal` border, a dot, Nunito 800 12. When the portion slider changes, the grams in the tags scale with it (`round(g × factor / 5) × 5`). Pure `scaledTags(items, factor)` with tests.
5. Food screen: the Scan food button uses `tealTint` fill, `onTealTint` text and a `tealDeep` icon (not black).

## Tests
`foodPlateLogic.test.ts`: for each dish, the shapes match the SVG in `assets/plates/<dish>.svg` (compare a few key attributes, e.g. the count of shapes and the first 3 positions); `dishFor` cases; `scaledTags` rounding.

## Done when
- [ ] Plates look like `assets/plates-body-sheet.png` (top row). Scan tags scale.
- [ ] Closes #358.
