import { type FoodLogInsert, type MealSlot, logRow } from './tracker.ts';
import { type MacroProfile, macrosForPortion } from './portion.ts';
import { type ScannedItem, SCAN_MAX_GRAMS } from './scan.ts';

// The screen after a photo scan: the foods the model saw, with grams you can change, foods you can remove or add, and the total.
// Calories always come from the catalogue match; an item with no match has no numbers until the person picks a food for it.

export interface ConfirmItem {
  /** Stable id for the list (the screen edits an item by it). */
  key: string;
  /** What was seen, or the catalogue name once matched. */
  name: string;
  grams: number;
  confidence: ScannedItem['confidence'] | 'manual';
  match: { id: string; name: string; per100: MacroProfile } | null;
}

export interface CatalogHit {
  id: string;
  name: string;
  per100: MacroProfile;
}

export const PHOTO_DEFAULT_GRAMS = 100;
const clampGrams = (g: number): number =>
  Number.isFinite(g)
    ? Math.min(SCAN_MAX_GRAMS, Math.max(1, Math.round(g * 10) / 10))
    : PHOTO_DEFAULT_GRAMS;

export const toConfirmItems = (scanned: readonly ScannedItem[]): ConfirmItem[] =>
  scanned.map((s, i) => ({
    key: `scan-${i}`,
    name: s.match?.name ?? s.name,
    grams: clampGrams(s.grams),
    confidence: s.confidence,
    match: s.match ? { id: s.match.id, name: s.match.name, per100: s.match.per100 } : null,
  }));

export const setGrams = (
  items: readonly ConfirmItem[],
  key: string,
  grams: number,
): ConfirmItem[] => items.map((i) => (i.key === key ? { ...i, grams: clampGrams(grams) } : i));
export const removeItem = (items: readonly ConfirmItem[], key: string): ConfirmItem[] =>
  items.filter((i) => i.key !== key);

/** Pick a catalogue food for an item that had no match (or swap a wrong one). The grams stay. */
export const attachFood = (
  items: readonly ConfirmItem[],
  key: string,
  food: CatalogHit,
): ConfirmItem[] =>
  items.map((i) =>
    i.key === key
      ? { ...i, name: food.name, match: { id: food.id, name: food.name, per100: food.per100 } }
      : i,
  );

/** A food added by hand (searched in the catalogue): 100 g to start from. */
export const addFood = (
  items: readonly ConfirmItem[],
  food: CatalogHit,
  grams = PHOTO_DEFAULT_GRAMS,
): ConfirmItem[] => [
  ...items,
  {
    key: `added-${items.length}-${food.id}`,
    name: food.name,
    grams: clampGrams(grams),
    confidence: 'manual',
    match: { id: food.id, name: food.name, per100: food.per100 },
  },
];

/** Total of the foods that have numbers. */
export function confirmTotals(items: readonly ConfirmItem[]): MacroProfile {
  const t = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  for (const i of items) {
    if (!i.match) continue;
    const m = macrosForPortion(i.match.per100, i.grams);
    t.kcal += m.kcal;
    t.proteinG += m.proteinG;
    t.carbsG += m.carbsG;
    t.fatG += m.fatG;
  }
  return {
    kcal: Math.round(t.kcal),
    proteinG: Math.round(t.proteinG * 10) / 10,
    carbsG: Math.round(t.carbsG * 10) / 10,
    fatG: Math.round(t.fatG * 10) / 10,
  };
}

export const unmatchedCount = (items: readonly ConfirmItem[]): number =>
  items.filter((i) => !i.match).length;

/** Whether the meal can be logged: at least one food, and every food has a catalogue match (nothing is logged without numbers). */
export const canLogMeal = (items: readonly ConfirmItem[]): boolean =>
  items.length > 0 && unmatchedCount(items) === 0;

/** The rows to save: one per food, source `photo`. Null when the meal is not ready or an entry is not valid. */
export function mealRows(items: readonly ConfirmItem[], slot: MealSlot): FoodLogInsert[] | null {
  if (!canLogMeal(items)) return null;
  const rows: FoodLogInsert[] = [];
  for (const i of items) {
    const row = logRow({
      name: i.name,
      grams: i.grams,
      slot,
      source: 'photo',
      per100: i.match!.per100,
      foodRef: i.match!.id,
    });
    if (!row) return null;
    rows.push(row);
  }
  return rows;
}
