import { describe, expect, it } from 'vitest';
import { type FoodLog, dayProgress, groupBySlot, localDayRange, logRow, recentFoods, slotForHour } from './tracker';

const rice = { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 };
let n = 0;
const log = (over: Partial<FoodLog> = {}): FoodLog => ({ id: `id${n++}`, logged_at: '2026-12-04T08:00:00.000Z', meal_slot: 'breakfast', source: 'manual', name: 'Oats', grams: 80, kcal: 300, protein_g: 10, carbs_g: 50, fat_g: 6, food_ref: null, ...over });

describe('logRow', () => {
  it('works the macros out for the grams and trims the name', () => {
    expect(logRow({ name: '  Cooked rice ', grams: 150, slot: 'lunch', source: 'manual', per100: rice, foodRef: 'cooked-rice' })).toEqual({
      meal_slot: 'lunch', source: 'manual', name: 'Cooked rice', grams: 150, kcal: 195, protein_g: 4.1, carbs_g: 42, fat_g: 0.5, food_ref: 'cooked-rice',
    });
  });
  it('rounds the grams to one decimal and leaves the ref empty by default', () => {
    const r = logRow({ name: 'Rice', grams: 33.33, slot: 'dinner', source: 'barcode', per100: rice });
    expect(r?.grams).toBe(33.3);
    expect(r?.food_ref).toBeNull();
  });
  it('is null for an empty name, no grams, too many grams or a bad number', () => {
    for (const [name, grams] of [['', 100], ['   ', 100], ['Rice', 0], ['Rice', -5], ['Rice', 5001], ['Rice', NaN], ['x'.repeat(121), 100]] as const) {
      expect(logRow({ name, grams, slot: 'snack', source: 'manual', per100: rice })).toBeNull();
    }
    expect(logRow({ name: 'x'.repeat(120), grams: 5000, slot: 'snack', source: 'manual', per100: rice })).not.toBeNull();
  });
});

describe('slotForHour', () => {
  it('suggests a slot for the time of day', () => {
    expect([6, 10, 11, 15, 16, 17, 21, 22, 2].map(slotForHour)).toEqual(['breakfast', 'breakfast', 'lunch', 'lunch', 'snack', 'dinner', 'dinner', 'snack', 'snack']);
  });
});

describe('localDayRange', () => {
  it('runs from local midnight to the next local midnight', () => {
    const { from, to } = localDayRange(new Date(2026, 11, 4, 15, 30));
    expect(new Date(from).getHours()).toBe(0);
    expect(new Date(from).getDate()).toBe(4);
    expect(new Date(to).getDate()).toBe(5);
    expect(new Date(to).getHours()).toBe(0);
  });
});

describe('groupBySlot and dayProgress', () => {
  const logs = [
    log({ meal_slot: 'dinner', logged_at: '2026-12-04T19:00:00.000Z', name: 'Salmon', kcal: 400, protein_g: 40, carbs_g: 0, fat_g: 26 }),
    log({ meal_slot: 'breakfast', logged_at: '2026-12-04T08:30:00.000Z', name: 'Coffee', kcal: 10, protein_g: 0, carbs_g: 1, fat_g: 0 }),
    log({ meal_slot: 'breakfast', logged_at: '2026-12-04T08:00:00.000Z' }),
  ];
  it('groups in meal order with subtotals, in the order eaten, leaving out empty slots', () => {
    const g = groupBySlot(logs);
    expect(g.map((x) => x.slot)).toEqual(['breakfast', 'dinner']);
    expect(g[0].logs.map((l) => l.name)).toEqual(['Oats', 'Coffee']);
    expect(g[0].total).toEqual({ kcal: 310, proteinG: 10, carbsG: 51, fatG: 6 });
    expect(groupBySlot([])).toEqual([]);
  });
  it('compares the day with the target: left, fraction and over', () => {
    expect(dayProgress(logs, 2000)).toEqual({ eaten: { kcal: 710, proteinG: 50, carbsG: 51, fatG: 32 }, kcalLeft: 1290, fraction: 710 / 2000, kcalOver: 0 });
    const over = dayProgress(logs, 500);
    expect(over.kcalLeft).toBe(0);
    expect(over.fraction).toBe(1);
    expect(over.kcalOver).toBe(210);
  });
  it('has no left or fraction without a target', () => {
    expect(dayProgress(logs, null)).toMatchObject({ kcalLeft: null, fraction: 0, kcalOver: 0 });
    expect(dayProgress([], 2000)).toMatchObject({ kcalLeft: 2000, fraction: 0 });
  });
});

describe('recentFoods', () => {
  it('lists the newest first, once per name and grams, up to the limit', () => {
    const logs = [
      log({ name: 'Oats', grams: 80, logged_at: '2026-12-01T08:00:00.000Z' }),
      log({ name: 'oats', grams: 80, logged_at: '2026-12-03T08:00:00.000Z' }),
      log({ name: 'Oats', grams: 60, logged_at: '2026-12-02T08:00:00.000Z' }),
      log({ name: 'Rice', grams: 150, logged_at: '2026-12-04T12:00:00.000Z' }),
    ];
    const r = recentFoods(logs);
    expect(r.map((l) => `${l.name}|${l.grams}`)).toEqual(['Rice|150', 'oats|80', 'Oats|60']);
    expect(recentFoods(logs, 2)).toHaveLength(2);
  });
});
