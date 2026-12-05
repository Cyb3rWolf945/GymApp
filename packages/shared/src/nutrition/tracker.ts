import { z } from 'zod';
import { sumMacros } from './calc.ts';
import { type MacroProfile, macrosForPortion } from './portion.ts';

// Pure rules of the food tracker: which day a log belongs to, the row to save, the day's totals against the targets.

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];
export const FOOD_SOURCES = ['manual', 'barcode', 'photo'] as const;
export type FoodSource = (typeof FOOD_SOURCES)[number];

/** Bounds the database enforces too (`food_logs` check constraints). */
export const FOOD_LIMITS = { nameMax: 120, gramsMax: 5000 } as const;

/** A food log row as the app reads it. */
export interface FoodLog {
  id: string;
  logged_at: string;
  meal_slot: MealSlot;
  source: FoodSource;
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  food_ref: string | null;
}

/** What the app inserts (the database fills the owner, id and time). */
export interface FoodLogInsert {
  /** Only to put a removed log back where it was (Undo). */
  logged_at?: string;
  meal_slot: MealSlot;
  source: FoodSource;
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  food_ref: string | null;
}

const EntrySchema = z.object({
  name: z.string().trim().min(1).max(FOOD_LIMITS.nameMax),
  grams: z.number().finite().gt(0).max(FOOD_LIMITS.gramsMax),
  slot: z.enum(MEAL_SLOTS),
  source: z.enum(FOOD_SOURCES),
  foodRef: z.string().min(1).max(100).nullable().optional(),
});

/**
 * The row to save for `grams` of a food with the per-100 g profile `per100`, or null when the entry is not valid (no
 * name, grams not above 0 or over the limit). Grams are rounded to one decimal.
 */
export function logRow(entry: { name: string; grams: number; slot: MealSlot; source: FoodSource; per100: MacroProfile; foodRef?: string | null }): FoodLogInsert | null {
  const parsed = EntrySchema.safeParse({ ...entry, grams: Math.round(entry.grams * 10) / 10 });
  if (!parsed.success) return null;
  const m = macrosForPortion(entry.per100, parsed.data.grams);
  return { meal_slot: parsed.data.slot, source: parsed.data.source, name: parsed.data.name, grams: parsed.data.grams, kcal: m.kcal, protein_g: m.proteinG, carbs_g: m.carbsG, fat_g: m.fatG, food_ref: parsed.data.foodRef ?? null };
}

/** A meal slot for the time of day, to preselect when adding food: breakfast to 10:59, lunch 11:00 to 15:59, dinner 17:00 to 21:59, otherwise a snack. */
export function slotForHour(hour: number): MealSlot {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}

/** The start of the local calendar day and of the next one, as ISO strings (the range to read a day's logs with). */
export function localDayRange(date: Date): { from: string; to: string } {
  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const to = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

/** The macros of a log row, in the shape of the calculator. */
export const logMacros = (l: Pick<FoodLog, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>): MacroProfile => ({ kcal: l.kcal, proteinG: l.protein_g, carbsG: l.carbs_g, fatG: l.fat_g });

export interface SlotGroup {
  slot: MealSlot;
  logs: FoodLog[];
  total: MacroProfile;
}

/** The day's logs by meal slot, in meal order, each with its subtotal; slots with nothing logged are left out. Logs keep the order they were eaten in. */
export function groupBySlot(logs: readonly FoodLog[]): SlotGroup[] {
  return MEAL_SLOTS.map((slot) => {
    const inSlot = logs.filter((l) => l.meal_slot === slot).sort((a, b) => a.logged_at.localeCompare(b.logged_at));
    return { slot, logs: inSlot, total: sumMacros(inSlot.map(logMacros)) };
  }).filter((g) => g.logs.length > 0);
}

export interface DayProgress {
  eaten: MacroProfile;
  /** kcal left of the target, never below 0; null without a target. */
  kcalLeft: number | null;
  /** 0 to 1 of the kcal target (1 when over); 0 without a target. */
  fraction: number;
  /** kcal over the target (0 when under or without one). */
  kcalOver: number;
}

/** What was eaten in a day against its kcal target (training or rest day), if the profile has one. */
export function dayProgress(logs: readonly FoodLog[], targetKcal: number | null | undefined): DayProgress {
  const eaten = sumMacros(logs.map(logMacros));
  if (!targetKcal || targetKcal <= 0) return { eaten, kcalLeft: null, fraction: 0, kcalOver: 0 };
  return { eaten, kcalLeft: Math.max(0, targetKcal - eaten.kcal), fraction: Math.min(1, eaten.kcal / targetKcal), kcalOver: Math.max(0, eaten.kcal - targetKcal) };
}

/** Foods eaten lately, newest first, one per name and grams: to log the same thing again in one tap. */
export function recentFoods(logs: readonly FoodLog[], limit = 8): FoodLog[] {
  const seen = new Set<string>();
  const out: FoodLog[] = [];
  for (const l of [...logs].sort((a, b) => b.logged_at.localeCompare(a.logged_at))) {
    const key = `${l.name.toLowerCase()}|${l.grams}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(l);
    if (out.length >= limit) break;
  }
  return out;
}
