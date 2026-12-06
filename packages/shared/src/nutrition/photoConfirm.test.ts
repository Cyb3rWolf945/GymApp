import { describe, expect, it } from 'vitest';
import {
  addFood,
  attachFood,
  canLogMeal,
  confirmTotals,
  mealRows,
  removeItem,
  setGrams,
  toConfirmItems,
  unmatchedCount,
} from './photoConfirm.ts';
import type { ScannedItem } from './scan.ts';

const rice = {
  id: 'rice',
  name: 'Rice, cooked',
  per100: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 },
};
const scanned: ScannedItem[] = [
  {
    name: 'white rice',
    grams: 150,
    confidence: 'high',
    match: { ...rice, macros: { kcal: 195, proteinG: 4, carbsG: 42, fatG: 0.5 } },
  },
  { name: 'mystery sauce', grams: 40, confidence: 'low', match: null },
];

describe('the confirm list', () => {
  it('starts from the scan, with the catalogue name where there is a match', () => {
    const items = toConfirmItems(scanned);
    expect(items.map((i) => i.name)).toEqual(['Rice, cooked', 'mystery sauce']);
    expect(items[1].match).toBeNull();
    expect(unmatchedCount(items)).toBe(1);
  });
  it('edits the grams (kept inside 1 to 2000, bad input falls back to 100) and removes an item', () => {
    const items = toConfirmItems(scanned);
    expect(setGrams(items, 'scan-0', 200)[0].grams).toBe(200);
    expect(setGrams(items, 'scan-0', 0)[0].grams).toBe(1);
    expect(setGrams(items, 'scan-0', 99999)[0].grams).toBe(2000);
    expect(setGrams(items, 'scan-0', Number.NaN)[0].grams).toBe(100);
    expect(removeItem(items, 'scan-1').map((i) => i.key)).toEqual(['scan-0']);
  });
  it('totals only the foods that have numbers, and updates with the grams', () => {
    const items = toConfirmItems(scanned);
    expect(confirmTotals(items)).toEqual({ kcal: 195, proteinG: 4.1, carbsG: 42, fatG: 0.5 });
    expect(confirmTotals(setGrams(items, 'scan-0', 300)).kcal).toBe(390);
    expect(confirmTotals([])).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
  it('an item with no match gets a food from the catalogue, and a food can be added by hand', () => {
    let items = toConfirmItems(scanned);
    items = attachFood(items, 'scan-1', {
      id: 'tom',
      name: 'Tomato sauce',
      per100: { kcal: 40, proteinG: 1.5, carbsG: 7, fatG: 0.5 },
    });
    expect(items[1]).toMatchObject({ name: 'Tomato sauce', grams: 40 });
    expect(unmatchedCount(items)).toBe(0);
    items = addFood(items, rice);
    expect(items).toHaveLength(3);
    expect(items[2]).toMatchObject({ grams: 100, confidence: 'manual' });
  });
});

describe('logging the meal', () => {
  it('is blocked while something has no numbers, or the list is empty', () => {
    const items = toConfirmItems(scanned);
    expect(canLogMeal(items)).toBe(false);
    expect(mealRows(items, 'lunch')).toBeNull();
    expect(canLogMeal([])).toBe(false);
  });
  it('makes one photo row per food, with calories from the catalogue', () => {
    const items = removeItem(toConfirmItems(scanned), 'scan-1');
    const rows = mealRows(items, 'dinner')!;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: 'Rice, cooked',
      grams: 150,
      kcal: 195,
      meal_slot: 'dinner',
      source: 'photo',
      food_ref: 'rice',
    });
  });
});
