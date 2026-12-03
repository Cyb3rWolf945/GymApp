import type { NutritionPlan } from '../ai/schemas.ts';
import type { ShoppingRecipe } from './shopping.ts';
import { terms } from './foodPreferences.ts';

// "Edit a meal's ingredients": swap one ingredient of a meal for another. The replacement keeps the grams of the one it replaces, so the
// recipe's calories and macros move by the difference between the two foods. The result is a "virtual recipe" (the base slug plus a short
// id of the edits), so every screen that totals a plan by recipe slug follows without knowing about edits.

export interface IngredientFacts {
  name: string;
  category: string | null;
  allergens: readonly string[];
  kcal_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
}

/** A library recipe with what editing needs: macros per serving, the servings the stored grams are for, and its ingredients. */
export interface EditableRecipe {
  slug: string;
  name: string;
  servings: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  ingredients: { name: string; category: string | null; grams: number }[];
}

export interface IngredientEditRow {
  day_index: number;
  meal_index: number;
  recipe_slug: string;
  from_ingredient: string;
  to_ingredient: string;
  created_at: string;
}

export const VIRTUAL_SEPARATOR = '~';
/** The library slug behind a slug that may be a virtual (edited) recipe. */
export const baseSlug = (slug: string): string => slug.split(VIRTUAL_SEPARATOR)[0]!;
export const isVirtualSlug = (slug: string): boolean => slug.includes(VIRTUAL_SEPARATOR);

const NOT_VEGETARIAN = new Set(['meat', 'fish_seafood']);
const NOT_VEGAN = new Set([...NOT_VEGETARIAN, 'dairy', 'eggs']);

/** Whether this person can eat the ingredient: none of their allergens, and a category their diet allows. */
export function ingredientAllowed(i: Pick<IngredientFacts, 'category' | 'allergens'>, profile: { diet: string; allergens: readonly string[] }): boolean {
  if (i.allergens.some((a) => profile.allergens.includes(a))) return false;
  const c = i.category ?? '';
  if (profile.diet === 'vegan' && NOT_VEGAN.has(c)) return false;
  if (profile.diet === 'vegetarian' && NOT_VEGETARIAN.has(c)) return false;
  return true;
}

/** Replacements to offer for one ingredient of a recipe: allowed for this person, not already in the recipe, matching the typed words. */
export function replacementOptions(
  all: readonly IngredientFacts[],
  inRecipe: readonly string[],
  profile: { diet: string; allergens: readonly string[] },
  query = '',
  limit = 12,
): IngredientFacts[] {
  const taken = new Set(inRecipe.map((n) => n.toLowerCase()));
  const words = terms(query);
  return all
    .filter((i) => !taken.has(i.name.toLowerCase()) && ingredientAllowed(i, profile) && i.kcal_per_100g !== null)
    .filter((i) => words.length === 0 || words.every((w) => i.name.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, limit);
}

const per = (v: number | null) => v ?? 0;

/** How much one serving's calories and macros move when `grams` of `from` (whole recipe) become `to`. */
export function swapDelta(grams: number, servings: number, from: IngredientFacts, to: IngredientFacts) {
  const f = grams / 100 / Math.max(1, servings);
  return {
    kcal: f * (per(to.kcal_per_100g) - per(from.kcal_per_100g)),
    protein_g: f * (per(to.protein_per_100g) - per(from.protein_per_100g)),
    carbs_g: f * (per(to.carbs_per_100g) - per(from.carbs_per_100g)),
    fat_g: f * (per(to.fat_per_100g) - per(from.fat_per_100g)),
  };
}

const hash = (s: string): string => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

export interface AppliedEdit {
  from: string;
  to: string;
}

/** The recipe with its swaps applied, under a virtual slug. Swaps whose ingredients are missing (from not in the recipe, to unknown) are skipped. */
export function editedRecipe(base: EditableRecipe, edits: readonly AppliedEdit[], catalog: ReadonlyMap<string, IngredientFacts>): { recipe: EditableRecipe; applied: AppliedEdit[] } {
  let { kcal, protein_g, carbs_g, fat_g } = base;
  let ingredients = base.ingredients.map((i) => ({ ...i }));
  const applied: AppliedEdit[] = [];
  const seenFrom = new Set<string>();
  for (const e of edits) {
    const fromFacts = catalog.get(e.from.toLowerCase());
    const toFacts = catalog.get(e.to.toLowerCase());
    const row = ingredients.find((i) => i.name.toLowerCase() === e.from.toLowerCase());
    if (!fromFacts || !toFacts || !row || seenFrom.has(e.from.toLowerCase()) || ingredients.some((i) => i.name.toLowerCase() === e.to.toLowerCase())) continue;
    const d = swapDelta(row.grams, base.servings, fromFacts, toFacts);
    kcal += d.kcal;
    protein_g += d.protein_g;
    carbs_g += d.carbs_g;
    fat_g += d.fat_g;
    ingredients = ingredients.map((i) => (i === row ? { name: toFacts.name, category: toFacts.category, grams: i.grams } : i));
    seenFrom.add(e.from.toLowerCase());
    applied.push(e);
  }
  if (applied.length === 0) return { recipe: base, applied };
  const id = hash(applied.map((e) => `${e.from}>${e.to}`).join('|'));
  const names = applied.map((e) => e.to.toLowerCase()).join(', ');
  return { recipe: { ...base, ingredients, slug: `${base.slug}${VIRTUAL_SEPARATOR}${id}`, name: `${base.name} (with ${names})`, kcal: Math.max(0, kcal), protein_g: Math.max(0, protein_g), carbs_g: Math.max(0, carbs_g), fat_g: Math.max(0, fat_g) }, applied };
}

const mealKey = (day: number, meal: number) => `${day}-${meal}`;

/** The newest swap of each ingredient, per meal. */
export function effectiveEdits(rows: readonly IngredientEditRow[]): Map<string, IngredientEditRow[]> {
  const out = new Map<string, Map<string, IngredientEditRow>>();
  for (const r of [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const k = mealKey(r.day_index, r.meal_index);
    const m = out.get(k) ?? new Map<string, IngredientEditRow>();
    m.set(r.from_ingredient.toLowerCase(), r);
    out.set(k, m);
  }
  return new Map([...out.entries()].map(([k, m]) => [k, [...m.values()]]));
}

/**
 * Put the user's ingredient swaps on top of the plan: each edited meal gets a virtual recipe slug. Returns the new plan, the virtual
 * recipes (to add to the library the screens total from) and the ingredients each one has (for the shopping list). Edits that no longer
 * fit (the meal has another recipe now, or the swap breaks the person's allergens or diet) are skipped.
 */
export function applyIngredientEdits(
  plan: NutritionPlan,
  rows: readonly IngredientEditRow[],
  recipes: ReadonlyMap<string, EditableRecipe>,
  catalog: ReadonlyMap<string, IngredientFacts>,
  profile: { diet: string; allergens: readonly string[] },
): { plan: NutritionPlan; virtual: EditableRecipe[]; shopping: Map<string, ShoppingRecipe> } {
  const byMeal = effectiveEdits(rows);
  const virtual = new Map<string, EditableRecipe>();
  const days = plan.days.map((d, di) => ({
    ...d,
    meals: d.meals.map((m, mi) => {
      const edits = (byMeal.get(mealKey(di, mi)) ?? []).filter((e) => e.recipe_slug === m.recipeSlug).filter((e) => {
        const to = catalog.get(e.to_ingredient.toLowerCase());
        return !!to && ingredientAllowed(to, profile);
      });
      const base = recipes.get(m.recipeSlug);
      if (!base || edits.length === 0) return m;
      const { recipe, applied } = editedRecipe(base, edits.map((e) => ({ from: e.from_ingredient, to: e.to_ingredient })), catalog);
      if (applied.length === 0) return m;
      virtual.set(recipe.slug, recipe);
      return { ...m, recipeSlug: recipe.slug };
    }),
  }));
  const shopping = new Map([...virtual.values()].map((r) => [r.slug, { servings: r.servings, ingredients: r.ingredients }]));
  return { plan: { ...plan, days }, virtual: [...virtual.values()], shopping };
}
