import { describe, expect, it } from 'vitest';
import type { NutritionPlan } from '../ai/schemas.ts';
import { applyIngredientEdits, baseSlug, editedRecipe, effectiveEdits, ingredientAllowed, isVirtualSlug, replacementOptions, swapDelta, type EditableRecipe, type IngredientEditRow, type IngredientFacts } from './ingredientEdits.ts';
import { buildShoppingList } from './shopping.ts';
import { nutritionDayTotals } from '../ai/validator.ts';

const fact = (name: string, category: string, kcal: number, p: number, c: number, f: number, allergens: string[] = []): IngredientFacts => ({ name, category, allergens, kcal_per_100g: kcal, protein_per_100g: p, carbs_per_100g: c, fat_per_100g: f });
const catalog = new Map([
  fact('Chicken breast', 'meat', 165, 31, 0, 3.6),
  fact('Tofu', 'plant_protein', 76, 8, 2, 4.8, ['soy']),
  fact('Lentils', 'legumes', 116, 9, 20, 0.4),
  fact('Salmon', 'fish_seafood', 208, 20, 0, 13, ['fish']),
  fact('Cooked rice', 'grains', 130, 2.7, 28, 0.3),
  fact('Yogurt', 'dairy', 60, 10, 4, 0.4, ['lactose']),
].map((i) => [i.name.toLowerCase(), i]));
// 2 servings in the whole recipe: 360 g chicken, 400 g rice. Per serving: 1 kcal figures below follow.
const bowl: EditableRecipe = { slug: 'chicken-rice-bowl', name: 'Chicken rice bowl', servings: 2, kcal: 700, protein_g: 55, carbs_g: 70, fat_g: 10, ingredients: [{ name: 'Chicken breast', category: 'meat', grams: 360 }, { name: 'Cooked rice', category: 'grains', grams: 400 }] };
const row = (over: Partial<IngredientEditRow> = {}): IngredientEditRow => ({ day_index: 0, meal_index: 0, recipe_slug: 'chicken-rice-bowl', from_ingredient: 'Chicken breast', to_ingredient: 'Tofu', created_at: '2026-12-01T10:00:00Z', ...over });
const plan = { rationale: 'x', days: [{ dayType: 'training', kcal: 2000, proteinG: 100, carbsG: 200, fatG: 50, meals: [{ name: 'Lunch', recipeSlug: 'chicken-rice-bowl', portions: 1.5 }] }] } as NutritionPlan;

describe('swapDelta', () => {
  it('is the difference between the two foods for the grams replaced, per serving', () => {
    const d = swapDelta(360, 2, catalog.get('chicken breast')!, catalog.get('tofu')!);
    // 360 g / 2 servings = 1.8 x 100 g per serving: kcal (76 - 165) x 1.8, protein (8 - 31) x 1.8
    expect(d.kcal).toBeCloseTo(-160.2, 5);
    expect(d.protein_g).toBeCloseTo(-41.4, 5);
    expect(d.fat_g).toBeCloseTo(2.16, 5);
  });
});

describe('editedRecipe', () => {
  it('changes the macros by the swap, renames, swaps the ingredient and gets a virtual slug', () => {
    const { recipe, applied } = editedRecipe(bowl, [{ from: 'Chicken breast', to: 'Tofu' }], catalog);
    expect(applied).toHaveLength(1);
    expect(isVirtualSlug(recipe.slug)).toBe(true);
    expect(baseSlug(recipe.slug)).toBe('chicken-rice-bowl');
    expect(recipe.kcal).toBeCloseTo(700 - 160.2, 5);
    expect(recipe.name).toBe('Chicken rice bowl (with tofu)');
    expect(recipe.ingredients.map((i) => [i.name, i.grams])).toEqual([['Tofu', 360], ['Cooked rice', 400]]);
    expect(bowl.ingredients[0]!.name).toBe('Chicken breast'); // input untouched
  });
  it('skips a swap whose ingredient is not in the recipe, is unknown, is already in the recipe, or repeats a from', () => {
    for (const e of [{ from: 'Salmon', to: 'Tofu' }, { from: 'Chicken breast', to: 'Mystery' }, { from: 'Chicken breast', to: 'Cooked rice' }]) expect(editedRecipe(bowl, [e], catalog).applied).toEqual([]);
    expect(editedRecipe(bowl, [{ from: 'Chicken breast', to: 'Tofu' }, { from: 'Chicken breast', to: 'Lentils' }], catalog).applied).toHaveLength(1);
  });
  it('the same edits always give the same slug; other edits give another', () => {
    const a = editedRecipe(bowl, [{ from: 'Chicken breast', to: 'Tofu' }], catalog).recipe.slug;
    expect(editedRecipe(bowl, [{ from: 'Chicken breast', to: 'Tofu' }], catalog).recipe.slug).toBe(a);
    expect(editedRecipe(bowl, [{ from: 'Chicken breast', to: 'Lentils' }], catalog).recipe.slug).not.toBe(a);
  });
});

describe('allowed replacements', () => {
  const all = [...catalog.values()];
  it('never offers an allergen or a food the diet rules out, or one already in the recipe', () => {
    const names = (p: { diet: string; allergens: string[] }, q = '') => replacementOptions(all, ['Chicken breast', 'Cooked rice'], p, q).map((i) => i.name);
    expect(names({ diet: 'omnivore', allergens: [] })).toEqual(['Lentils', 'Salmon', 'Tofu', 'Yogurt']);
    expect(names({ diet: 'omnivore', allergens: ['soy', 'fish'] })).toEqual(['Lentils', 'Yogurt']);
    expect(names({ diet: 'vegetarian', allergens: [] })).toEqual(['Lentils', 'Tofu', 'Yogurt']);
    expect(names({ diet: 'vegan', allergens: [] })).toEqual(['Lentils', 'Tofu']);
    expect(names({ diet: 'omnivore', allergens: [] }, 'len')).toEqual(['Lentils']);
    expect(ingredientAllowed(catalog.get('tofu')!, { diet: 'vegan', allergens: ['soy'] })).toBe(false);
  });
});

describe('applyIngredientEdits', () => {
  const recipes = new Map([[bowl.slug, bowl]]);
  const profile = { diet: 'omnivore', allergens: [] as string[] };
  it('gives the meal a virtual recipe so totals and the shopping list follow', () => {
    const out = applyIngredientEdits(plan, [row()], recipes, catalog, profile);
    const slug = out.plan.days[0]!.meals[0]!.recipeSlug;
    expect(isVirtualSlug(slug)).toBe(true);
    const lib = new Map([...out.virtual.map((r) => [r.slug, { slug: r.slug, name: r.name, diet: 'omnivore', kcal: r.kcal, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, allergens: [] as string[] }] as const)]);
    expect(nutritionDayTotals(out.plan.days[0]!, lib as never).kcal).toBeCloseTo((700 - 160.2) * 1.5, 4);
    const groups = buildShoppingList(out.plan, { training: 7, rest: 0 }, out.shopping);
    const items = groups.flatMap((g) => g.items.map((i) => i.label));
    expect(items).toContain('Tofu');
    expect(items).not.toContain('Chicken breast');
  });
  it('ignores edits made for another recipe, ones that break the diet or allergens, and meals without edits', () => {
    expect(applyIngredientEdits(plan, [row({ recipe_slug: 'other' })], recipes, catalog, profile).plan).toEqual(plan);
    expect(applyIngredientEdits(plan, [row()], recipes, catalog, { diet: 'omnivore', allergens: ['soy'] }).plan).toEqual(plan);
    expect(applyIngredientEdits(plan, [row({ to_ingredient: 'Yogurt' })], recipes, catalog, { diet: 'vegan', allergens: [] }).plan).toEqual(plan);
    expect(applyIngredientEdits(plan, [], recipes, catalog, profile).plan).toEqual(plan);
  });
  it('the newest swap of an ingredient wins', () => {
    const out = applyIngredientEdits(plan, [row({ to_ingredient: 'Lentils', created_at: '2026-12-02T10:00:00Z' }), row()], recipes, catalog, profile);
    expect(out.virtual[0]!.name).toBe('Chicken rice bowl (with lentils)');
    expect(effectiveEdits([row(), row({ to_ingredient: 'Lentils', created_at: '2026-12-02' })]).get('0-0')).toHaveLength(1);
  });
});
