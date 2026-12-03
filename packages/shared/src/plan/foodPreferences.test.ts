import { describe, expect, it } from 'vitest';
import type { RecipeCandidate } from '../ai/prompts.ts';
import {
  MAX_PREFERENCES_PER_KIND,
  applyFoodPreferences,
  checkAddPreference,
  cleanPreference,
  hitsAvoid,
  likeScore,
  namesOf,
  requestScore,
  suggestIngredients,
  terms,
} from './foodPreferences.ts';
import { mealOptions } from './mealOptions.ts';

const r = (
  slug: string,
  name: string,
  kcal: number,
  ingredients: string[],
  extra: Partial<RecipeCandidate> = {},
): RecipeCandidate => ({
  slug,
  name,
  diet: 'omnivore',
  kcal,
  protein_g: 30,
  carbs_g: 40,
  fat_g: 15,
  allergens: [],
  meal_types: ['lunch'],
  ingredients,
  ...extra,
});
const input = (library: RecipeCandidate[], extra = {}) => ({
  current: { slug: 'cur', kcal: 500, portions: 1, proteinG: 30 },
  slotName: 'Lunch',
  library,
  profile: { diet: 'omnivore' as const, allergens: [] as never[] },
  ...extra,
});
const slugs = (o: ReturnType<typeof mealOptions>) => o.map((x) => x.recipe.slug);

describe('preference text and limits', () => {
  it('cleans to one short plain line', () => {
    expect(cleanPreference('  Greek   yogurt ')).toBe('Greek yogurt');
    expect(cleanPreference('<b>oats</b>')).toBe('oats');
    expect(cleanPreference('   ')).toBeNull();
    expect(cleanPreference('x'.repeat(41))).toBeNull();
  });
  it('refuses empty, repeated (any case) and too many', () => {
    const list = [{ kind: 'like' as const, name: 'Oats' }];
    expect(checkAddPreference(list, 'like', '')).toBe('empty');
    expect(checkAddPreference(list, 'like', 'oats')).toBe('duplicate');
    expect(checkAddPreference(list, 'avoid', 'oats')).toBe('ok'); // another kind
    const full = Array.from({ length: MAX_PREFERENCES_PER_KIND }, (_, i) => ({
      kind: 'like' as const,
      name: `food ${i}`,
    }));
    expect(checkAddPreference(full, 'like', 'one more')).toBe('full');
    expect(namesOf([...list, { kind: 'avoid', name: 'tofu' }], 'avoid')).toEqual(['tofu']);
  });
  it('suggests ingredients: starts with first, then contains, at most 5, from 2 letters', () => {
    const names = ['Chicken breast', 'Avocado', 'Rice', 'Rye bread', 'Brown rice', 'Chickpeas'];
    expect(suggestIngredients('ri', names)).toEqual(['Rice', 'Brown rice']);
    expect(suggestIngredients('chick', names)).toEqual(['Chicken breast', 'Chickpeas']);
    expect(suggestIngredients('c', names)).toEqual([]);
    expect(suggestIngredients('e', names)).toEqual([]);
  });
});

describe('matching a request', () => {
  it('ignores filler words and plurals', () => {
    expect(terms('a chicken wrap with the avocados')).toEqual(['chicken', 'wrap', 'avocado']);
  });
  it('scores name matches above ingredient matches, and 0 for no match', () => {
    const wrap = r('w', 'Chicken wrap', 500, ['chicken breast', 'tortilla', 'avocado']);
    const bowl = r('b', 'Rice bowl', 500, ['rice', 'chicken breast']);
    expect(requestScore(wrap, 'chicken wrap with avocado')).toBe(5);
    expect(requestScore(bowl, 'chicken wrap with avocado')).toBe(1);
    expect(requestScore(bowl, 'pancakes')).toBe(0);
  });
  it('counts liked foods and finds foods to avoid', () => {
    const wrap = r('w', 'Chicken wrap', 500, ['chicken breast', 'avocado']);
    expect(likeScore(wrap, ['avocado', 'salmon'])).toBe(1);
    expect(hitsAvoid(wrap, ['avocado'])).toBe(true);
    expect(hitsAvoid(wrap, ['tofu'])).toBe(false);
  });
});

describe('options follow the preferences, never over allergens or diet', () => {
  const lib = [
    r('cur', 'Current', 500, ['beef']),
    r('a', 'Beef chilli', 500, ['beef', 'beans']),
    r('b', 'Salmon bowl', 505, ['salmon', 'rice']),
    r('c', 'Chicken wrap', 495, ['chicken breast', 'avocado']),
  ];
  it('a liked food moves its recipe up', () => {
    const plain = slugs(mealOptions(input(lib)));
    const liked = slugs(mealOptions(input(lib, { likes: ['salmon'] })));
    expect(liked[0]).toBe('b');
    expect(plain[0]).not.toBe('b');
  });
  it('a food to avoid is dropped while other options fill the list', () => {
    const more = [
      ...lib,
      r('d', 'Turkey pasta', 500, ['turkey', 'pasta']),
      r('e', 'Egg fried rice', 500, ['egg', 'rice']),
    ];
    const got = slugs(mealOptions(input(more, { avoids: ['salmon'] })));
    expect(got).not.toContain('b');
    expect(got.length).toBeGreaterThanOrEqual(3);
    // Like a dislike, it is given up when nothing else could fill the list.
    expect(slugs(mealOptions(input(lib, { avoids: ['salmon'] })))).toContain('b');
  });
  it('a request returns only matching recipes, scaled to the slot, best first', () => {
    const got = mealOptions(input(lib, { request: 'chicken wrap with avocado' }));
    expect(slugs(got)).toEqual(['c']);
    expect(got[0].kcal).toBeGreaterThan(450);
    expect(got[0].kcal).toBeLessThan(550);
    expect(mealOptions(input(lib, { request: 'pancakes' }))).toEqual([]);
  });
  it('a request never gets around an allergen', () => {
    const nuts = [
      r('cur', 'Current', 500, ['beef']),
      r('n', 'Chicken wrap', 500, ['chicken', 'peanut'], { allergens: ['nuts'] }),
    ];
    expect(
      mealOptions({
        ...input(nuts, { request: 'chicken wrap' }),
        profile: { diet: 'omnivore', allergens: ['nuts'] },
      }),
    ).toEqual([]);
  });
});

describe('applyFoodPreferences', () => {
  const r = (name: string, ingredients: string[]) => ({ name, ingredients });
  const many = Array.from({ length: 14 }, (_, i) => r(`Plain dish ${i}`, ['Rice']));
  it('drops recipes with a food to avoid and puts liked foods and favourite meals first', () => {
    const lib = [...many, r('Tofu bowl', ['Tofu', 'Rice']), r('Salmon plate', ['Salmon']), r('Oat bowl', ['Oats'])];
    const out = applyFoodPreferences(lib, [
      { kind: 'avoid', name: 'salmon' },
      { kind: 'like', name: 'tofu' },
      { kind: 'favourite', name: 'oat bowl' },
    ]);
    expect(out.library.map((x) => x.name)).not.toContain('Salmon plate');
    expect(out.avoided).toBe(1);
    expect(out.library.slice(0, 2).map((x) => x.name).sort()).toEqual(['Oat bowl', 'Tofu bowl']);
  });
  it('keeps the original order among equals and never adds anything', () => {
    const out = applyFoodPreferences(many, [{ kind: 'like', name: 'quinoa' }]);
    expect(out.library).toEqual(many);
    expect(applyFoodPreferences(many, [])).toEqual({ library: many, avoided: 0 });
  });
  it('does not strip the library below a workable size: then avoids only stop ranking up', () => {
    const lib = [r('Salmon a', ['Salmon']), r('Salmon b', ['Salmon']), r('Rice', ['Rice'])];
    const out = applyFoodPreferences(lib, [{ kind: 'avoid', name: 'salmon' }]);
    expect(out.library).toHaveLength(3);
    expect(out.avoided).toBe(0);
  });
});
