import { type MacroProfile, macrosForPortion } from './portion.ts';

// The deterministic nutrition calculator for logged food: grams x per-100 g macros, totals, and matching a food name to
// a catalogue entry. Calories and macros come from here and from the catalogue, never from a language model.

/** One logged food: what it is, how much, and the per-100 g profile it is worked out from. */
export interface FoodItem {
  name: string;
  grams: number;
  per100: MacroProfile;
}

const ZERO: MacroProfile = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** The macros of each item (see `macrosForPortion`), in the same order. */
export const itemMacros = (items: readonly FoodItem[]): MacroProfile[] => items.map((i) => macrosForPortion(i.per100, i.grams));

/** The total of a list of macro profiles: kcal as a whole number, grams to one decimal. Empty list: zeros. */
export function sumMacros(list: readonly MacroProfile[]): MacroProfile {
  const t = list.reduce((a, m) => ({ kcal: a.kcal + m.kcal, proteinG: a.proteinG + m.proteinG, carbsG: a.carbsG + m.carbsG, fatG: a.fatG + m.fatG }), ZERO);
  return { kcal: Math.round(t.kcal), proteinG: round1(t.proteinG), carbsG: round1(t.carbsG), fatG: round1(t.fatG) };
}

/** The total of what was eaten: the sum of each item's rounded macros, so the total matches the rows shown. */
export const totalMacros = (items: readonly FoodItem[]): MacroProfile => sumMacros(itemMacros(items));

/** A food name reduced to lowercase words with no accents, punctuation or plural "s": "Chicken breasts, grilled" -> "chicken breast grilled". */
export function normalizeFoodName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ');
}

export interface CatalogFood {
  id: string;
  name: string;
}

/**
 * The catalogue food that best matches a detected name, or null when nothing matches well enough. An exact match (after
 * normalising) wins; otherwise the food sharing the most words with the name, as long as it covers every word of the
 * shorter of the two (so "rice" finds "cooked rice" but "rice pudding" does not find "cooked rice"). Ties go to the shorter name.
 */
export function matchFood<T extends CatalogFood>(query: string, catalog: readonly T[]): T | null {
  const q = normalizeFoodName(query);
  if (!q) return null;
  const qWords = new Set(q.split(' '));
  let best: { food: T; shared: number; len: number } | null = null;
  for (const food of catalog) {
    const n = normalizeFoodName(food.name);
    if (n === q) return food;
    const nWords = n.split(' ').filter(Boolean);
    const shared = nWords.filter((w) => qWords.has(w)).length;
    const shorter = Math.min(qWords.size, nWords.length);
    if (shared === 0 || shared < shorter) continue;
    if (!best || shared > best.shared || (shared === best.shared && nWords.length < best.len)) best = { food, shared, len: nWords.length };
  }
  return best?.food ?? null;
}
