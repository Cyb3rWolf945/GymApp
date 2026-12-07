import { describe, expect, it } from 'vitest';
import type { RecipeCandidate } from '../ai/prompts.ts';
import type { NutritionPlan } from '../ai/schemas.ts';
import { StoredAlternativesSchema, buildAlternatives, storedFirst, storedOptions } from './alternatives.ts';
import type { MealOption } from './mealOptions.ts';

const r = (slug: string, kcal: number, extra: Partial<RecipeCandidate> = {}): RecipeCandidate => ({
  slug, name: slug, diet: 'omnivore', kcal, protein_g: 30, carbs_g: 40, fat_g: 15, allergens: [], meal_types: ['breakfast', 'lunch', 'dinner', 'snack'], ...extra,
});
const library = [r('cur-a', 500), r('cur-b', 500), r('alt-1', 505), r('alt-2', 495), r('alt-3', 510), r('alt-4', 490), r('nutty', 500, { allergens: ['nuts'] })];
const plan = (): NutritionPlan => ({
  days: [{ dayType: 'training', meals: [{ name: 'Lunch', recipeSlug: 'cur-a', portions: 1 }, { name: 'Dinner', recipeSlug: 'cur-b', portions: 1 }], kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 }],
  rationale: 'x',
});
const profile = { diet: 'omnivore' as const, allergens: [] as never[] };

describe('StoredAlternativesSchema', () => {
  const ok = [{ day: 0, slot: 1, options: [{ recipeSlug: 'alt-1', portions: 1.5 }] }];
  it('accepts a valid list, and an empty one', () => {
    expect(StoredAlternativesSchema.safeParse(ok).success).toBe(true);
    expect(StoredAlternativesSchema.safeParse([]).success).toBe(true);
  });
  it('rejects more than 3 options for a slot', () => {
    const four = [{ day: 0, slot: 0, options: [1, 2, 3, 4].map((i) => ({ recipeSlug: `a-${i}`, portions: 1 })) }];
    expect(StoredAlternativesSchema.safeParse(four).success).toBe(false);
  });
  it('rejects portions outside 0.5 to 3 or not in 0.5 steps, and a bad day or slot', () => {
    for (const portions of [0, 0.25, 3.5, 1.3]) expect(StoredAlternativesSchema.safeParse([{ day: 0, slot: 0, options: [{ recipeSlug: 'a', portions }] }]).success, String(portions)).toBe(false);
    expect(StoredAlternativesSchema.safeParse([{ day: 7, slot: 0, options: [] }]).success).toBe(false);
    expect(StoredAlternativesSchema.safeParse([{ day: 0, slot: 6, options: [] }]).success).toBe(false);
    expect(StoredAlternativesSchema.safeParse('nope').success).toBe(false);
  });
});

describe('buildAlternatives', () => {
  it('stores up to 3 ranked alternatives per slot, never the current meal or another meal of the day', () => {
    const out = buildAlternatives(plan(), { profile, library, seed: 'u1' });
    expect(out.map((e) => [e.day, e.slot])).toEqual([[0, 0], [0, 1]]);
    for (const e of out) {
      expect(e.options.length).toBeGreaterThan(0);
      expect(e.options.length).toBeLessThanOrEqual(3);
      const slugs = e.options.map((o) => o.recipeSlug);
      expect(slugs).not.toContain('cur-a');
      expect(slugs).not.toContain('cur-b');
    }
    expect(StoredAlternativesSchema.safeParse(out).success).toBe(true);
  });
  it('never stores an allergen or the wrong diet', () => {
    const lib = [...library, r('veg-nutty', 500, { diet: 'vegetarian', allergens: ['nuts'] })];
    const out = buildAlternatives(plan(), { profile: { diet: 'omnivore', allergens: ['nuts'] }, library: lib });
    expect(out.flatMap((e) => e.options.map((o) => o.recipeSlug))).not.toContain('nutty');
    expect(out.flatMap((e) => e.options.map((o) => o.recipeSlug))).not.toContain('veg-nutty');
    const veg = buildAlternatives(plan(), { profile: { diet: 'vegetarian', allergens: [] }, library: [r('cur-a', 500), r('cur-b', 500), r('meat', 500)] });
    expect(veg).toEqual([]);
  });
  it('skips a slot whose recipe is not in the library, and gives the same list for the same seed', () => {
    const p = plan();
    p.days[0]!.meals[0]!.recipeSlug = 'unknown';
    expect(buildAlternatives(p, { profile, library }).map((e) => e.slot)).toEqual([1]);
    expect(buildAlternatives(plan(), { profile, library, seed: 'a' })).toEqual(buildAlternatives(plan(), { profile, library, seed: 'a' }));
  });
});

describe('storedOptions', () => {
  const stored = [{ day: 0, slot: 1, options: [{ recipeSlug: 'alt-1', portions: 1 }, { recipeSlug: 'alt-2', portions: 1 }, { recipeSlug: 'nutty', portions: 1 }] }];
  const at = { day: 0, slot: 1 };

  it('turns stored slugs into options and recomputes kcal and protein from the library', () => {
    const got = storedOptions(stored, at, library, profile)!;
    expect(got.map((o) => o.recipe.slug)).toEqual(['alt-1', 'alt-2', 'nutty']);
    expect(got[0]).toMatchObject({ portions: 1, kcal: 505, proteinG: 30 });
  });
  it('is null for an old job with nothing stored, a slot without an entry, or data that is not valid', () => {
    expect(storedOptions(undefined, at, library, profile)).toBeNull();
    expect(storedOptions(null, at, library, profile)).toBeNull();
    expect(storedOptions(stored, { day: 0, slot: 0 }, library, profile)).toBeNull();
    expect(storedOptions([{ day: 0, slot: 1, options: [{ recipeSlug: 'alt-1', portions: 9 }] }], at, library, profile)).toBeNull();
    expect(storedOptions('garbage', at, library, profile)).toBeNull();
  });
  it('re-checks allergens and diet against the CURRENT profile: an unsafe stored meal is dropped, never shown', () => {
    const got = storedOptions(stored, at, library, { diet: 'omnivore', allergens: ['nuts'] })!;
    expect(got.map((o) => o.recipe.slug)).toEqual(['alt-1', 'alt-2']);
    expect(storedOptions([{ day: 0, slot: 1, options: [{ recipeSlug: 'nutty', portions: 1 }] }], at, library, { diet: 'omnivore', allergens: ['nuts'] })).toBeNull();
  });
  it('drops recipes that left the library and the ones to exclude (the current meal, meals already in the day)', () => {
    expect(storedOptions(stored, at, library.filter((x) => x.slug !== 'alt-1'), profile)!.map((o) => o.recipe.slug)).toEqual(['alt-2', 'nutty']);
    expect(storedOptions(stored, at, library, profile, ['alt-1', 'nutty'])!.map((o) => o.recipe.slug)).toEqual(['alt-2']);
  });
});

describe('storedFirst', () => {
  const o = (slug: string): MealOption => ({ recipe: r(slug, 500), portions: 1, kcal: 500, proteinG: 30 });
  it('puts the stored options first and adds the device ones without repeats', () => {
    expect(storedFirst([o('a'), o('b')], [o('b'), o('c'), o('a'), o('d')]).map((x) => x.recipe.slug)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('is the device list when nothing is stored (old jobs keep working)', () => {
    expect(storedFirst(null, [o('c')]).map((x) => x.recipe.slug)).toEqual(['c']);
    expect(storedFirst([], [o('c')]).map((x) => x.recipe.slug)).toEqual(['c']);
  });
});
