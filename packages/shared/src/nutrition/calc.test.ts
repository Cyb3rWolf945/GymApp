import { describe, expect, it } from 'vitest';
import { itemMacros, matchFood, normalizeFoodName, sumMacros, totalMacros } from './calc';

const rice = { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 };
const oil = { kcal: 884, proteinG: 0, carbsG: 0, fatG: 100 };

describe('totals', () => {
  it('works out each item and sums the rounded rows', () => {
    const items = [{ name: 'Cooked rice', grams: 150, per100: rice }, { name: 'Olive oil', grams: 10, per100: oil }];
    expect(itemMacros(items)).toEqual([{ kcal: 195, proteinG: 4.1, carbsG: 42, fatG: 0.5 }, { kcal: 88, proteinG: 0, carbsG: 0, fatG: 10 }]);
    expect(totalMacros(items)).toEqual({ kcal: 283, proteinG: 4.1, carbsG: 42, fatG: 10.5 });
  });
  it('is all zeros for nothing eaten, and ignores zero or bad grams', () => {
    expect(sumMacros([])).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
    expect(totalMacros([{ name: 'x', grams: 0, per100: rice }, { name: 'y', grams: NaN, per100: oil }])).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
  it('rounds the total to a whole kcal and one decimal of grams', () => {
    expect(sumMacros([{ kcal: 10, proteinG: 0.04, carbsG: 0.04, fatG: 0.04 }, { kcal: 10, proteinG: 0.04, carbsG: 0.04, fatG: 0.04 }])).toEqual({ kcal: 20, proteinG: 0.1, carbsG: 0.1, fatG: 0.1 });
  });
});

describe('normalizeFoodName', () => {
  it('lowercases, drops accents and punctuation, and singularises', () => {
    expect(normalizeFoodName('Chicken breasts, grilled')).toBe('chicken breast grilled');
    expect(normalizeFoodName('  Pão de Queijo ')).toBe('pao de queijo');
    expect(normalizeFoodName('Glass')).toBe('glass');
    expect(normalizeFoodName('')).toBe('');
  });
});

describe('matchFood', () => {
  const catalog = [
    { id: 'rice', name: 'Cooked rice' },
    { id: 'oats', name: 'Rolled oats' },
    { id: 'chicken', name: 'Chicken breast' },
    { id: 'chicken-grilled', name: 'Chicken breast grilled' },
    { id: 'lentils', name: 'Red lentils' },
  ];
  it('prefers an exact match after normalising', () => {
    expect(matchFood('chicken breasts', catalog)?.id).toBe('chicken');
    expect(matchFood('Chicken breast, grilled', catalog)?.id).toBe('chicken-grilled');
  });
  it('finds a food when the name is a part of it, or the other way round', () => {
    expect(matchFood('rice', catalog)?.id).toBe('rice');
    expect(matchFood('oats', catalog)?.id).toBe('oats');
    expect(matchFood('lentil', catalog)?.id).toBe('lentils');
  });
  it('does not match a different food that shares only some words', () => {
    expect(matchFood('rice pudding', catalog)).toBeNull();
    expect(matchFood('red cabbage', catalog)).toBeNull();
  });
  it('treats a word the same on both sides, even when singularising cuts it oddly', () => {
    expect(matchFood('hummus', [{ id: 'h', name: 'Hummus' }])?.id).toBe('h');
    expect(matchFood('couscous', [{ id: 'c', name: 'Couscous, cooked' }])?.id).toBe('c');
  });
  it('returns null for nothing or an unknown food', () => {
    expect(matchFood('', catalog)).toBeNull();
    expect(matchFood('dragon fruit', catalog)).toBeNull();
    expect(matchFood('rice', [])).toBeNull();
  });
});
