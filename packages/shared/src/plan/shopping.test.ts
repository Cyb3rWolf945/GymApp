import { describe, expect, it } from 'vitest';
import type { NutritionPlan } from '../ai/schemas.ts';
import { activeChecked, buildShoppingList, formatQuantity, shoppingMealKey, shoppingMealOptions, validMealKey, type ShoppingRecipe } from './shopping.ts';

const day = (dayType: 'training' | 'rest', meals: [string, number][]) => ({
  dayType, kcal: 2000, proteinG: 1, carbsG: 1, fatG: 1,
  meals: meals.map(([recipeSlug, portions], i) => ({ name: `M${i}`, recipeSlug, portions })),
});
const plan = (days: ReturnType<typeof day>[]) => ({ rationale: 'x', days }) as NutritionPlan;
const recipes = new Map<string, ShoppingRecipe>([
  ['oats', { servings: 2, ingredients: [{ name: 'Oats', category: 'grains', grams: 100 }, { name: 'Milk', category: 'dairy', grams: 400 }] }],
  ['rice', { servings: 1, ingredients: [{ name: 'Rice', category: 'grains', grams: 150 }, { name: 'Salt', category: null, grams: 3 }] }],
  ['bowl', { servings: 1, ingredients: [{ name: 'Rice', category: 'grains', grams: 50 }] }],
]);

describe('formatQuantity', () => {
  it('normalises grams and kilograms', () => {
    expect(formatQuantity(12)).toBe('10 g');
    expect(formatQuantity(1)).toBe('5 g');
    expect(formatQuantity(1000)).toBe('1 kg');
    expect(formatQuantity(1240)).toBe('1.24 kg');
    expect(formatQuantity(2500)).toBe('2.5 kg');
  });
});

describe('buildShoppingList', () => {
  const p = plan([day('training', [['oats', 1], ['rice', 2]]), day('rest', [['bowl', 1]])]);

  it('sums per week, scales by portions and servings, and merges the same ingredient', () => {
    const groups = buildShoppingList(p, { training: 3, rest: 4 }, recipes);
    const flat = Object.fromEntries(groups.flatMap((g) => g.items.map((i) => [i.label, i.grams])));
    // Oats: 100/2 × 1 × 3 = 150; Rice: 150×2×3 + 50×1×4 = 1100
    expect(flat).toMatchObject({ Oats: 150, Milk: 600, Rice: 1100 });
    expect(flat.Salt).toBeCloseTo(18);
  });

  it('groups by category in catalog order, unknown categories last, items sorted', () => {
    const groups = buildShoppingList(p, { training: 3, rest: 4 }, recipes);
    expect(groups.map((g) => g.category)).toEqual(['dairy', 'grains', 'other']);
    expect(groups[1].items.map((i) => i.label)).toEqual(['Oats', 'Rice']);
    expect(groups[1].items[1].quantity).toBe('1.1 kg');
  });

  it('follows the plan: a swapped meal changes the list; unknown recipes and unused day types are skipped', () => {
    const swapped = plan([day('training', [['bowl', 1]]), day('rest', [['ghost', 1]])]);
    const groups = buildShoppingList(swapped, { training: 7, rest: 0 }, recipes);
    expect(groups.flatMap((g) => g.items.map((i) => i.label))).toEqual(['Rice']);
    expect(groups[0].items[0].grams).toBe(350);
  });
});

describe('activeChecked', () => {
  it('drops checked labels that are no longer on the list', () => {
    const groups = buildShoppingList(plan([day('training', [['bowl', 1]])]), { training: 1, rest: 0 }, recipes);
    expect([...activeChecked(groups, ['Rice', 'Gone'])]).toEqual(['Rice']);
  });
});

describe('filter by meal', () => {
  const p = plan([day('training', [['oats', 1], ['rice', 2]]), day('rest', [['bowl', 1]])]);
  const weekdays = { training: 3, rest: 4 };
  it('lists every meal of the plan with its day type, slot and recipe', () => {
    expect(shoppingMealOptions(p)).toEqual([
      { key: '0-0', dayType: 'training', slot: 'M0', recipeSlug: 'oats' },
      { key: '0-1', dayType: 'training', slot: 'M1', recipeSlug: 'rice' },
      { key: '1-0', dayType: 'rest', slot: 'M0', recipeSlug: 'bowl' },
    ]);
    expect(shoppingMealKey(1, 0)).toBe('1-0');
  });
  it("shows only that meal's ingredients and amounts, grouped by category", () => {
    const g = buildShoppingList(p, weekdays, recipes, '0-1');
    expect(g.map((x) => x.category)).toEqual(['grains', 'other']);
    // 2 portions of a 1-serving recipe, on 3 training days: 150 g * 2 * 3 = 900 g of rice
    expect(g[0]!.items).toEqual([{ label: 'Rice', grams: 900, quantity: '900 g' }]);
    expect(g[1]!.items.map((i) => i.label)).toEqual(['Salt']);
  });
  it('the rest-day meal counts once per rest day', () => {
    expect(buildShoppingList(p, weekdays, recipes, '1-0')[0]!.items).toEqual([{ label: 'Rice', grams: 200, quantity: '200 g' }]);
  });
  it('all meals (no key) is the full list, and the meal lists add up to it', () => {
    const all = buildShoppingList(p, weekdays, recipes);
    expect(buildShoppingList(p, weekdays, recipes, null)).toEqual(all);
    const rice = (k: string) => buildShoppingList(p, weekdays, recipes, k).flatMap((x) => x.items).find((i) => i.label === 'Rice')?.grams ?? 0;
    expect(rice('0-1') + rice('1-0')).toBe(all.flatMap((x) => x.items).find((i) => i.label === 'Rice')!.grams);
  });
  it('an unknown meal is an empty list, and the URL value falls back to all meals', () => {
    expect(buildShoppingList(p, weekdays, recipes, '9-9')).toEqual([]);
    expect(validMealKey(p, '0-1')).toBe('0-1');
    expect(validMealKey(p, '9-9')).toBeNull();
    expect(validMealKey(p, 'nonsense')).toBeNull();
    expect(validMealKey(p, undefined)).toBeNull();
    expect(validMealKey(null, '0-1')).toBeNull();
  });
});
