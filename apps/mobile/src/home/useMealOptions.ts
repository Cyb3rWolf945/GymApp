import { useEffect, useState } from 'react';
import { type MealOption, type MealOptionsInput, type RecipeCandidate, mealOptions, namesOf, storedFirst, storedOptions } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { fetchFoodPreferences, fetchRecipeLibrary, fetchSwappedAway } from '../plan/api';

// One recipe library per app session, shared by Today and Nutrition (it changes with a data update, not with a swap).
let library: Promise<RecipeCandidate[]> | null = null;
const loadLibrary = (): Promise<RecipeCandidate[]> => {
  library ??= fetchRecipeLibrary().catch((e) => {
    library = null; // try again next time
    throw e;
  });
  return library;
};

export interface OptionSources {
  library: RecipeCandidate[];
  swappedAway: string[];
  /** Liked foods and favourite meals. */
  likes: string[];
  /** Foods to avoid. */
  avoids: string[];
}

/** Fetch the library again (a new meal was made for the user): the next options include it. */
export const refreshRecipeLibrary = (): Promise<RecipeCandidate[]> => {
  library = null;
  return loadLibrary();
};

/** The recipe library (one fetch per session), for screens that need a recipe the plan does not list yet. */
export const getRecipeLibrary = (): Promise<RecipeCandidate[]> => loadLibrary();

/** What the options need besides the plan: the recipe library, the recipes the user swapped away from before and their food preferences. `null` while loading or when it failed. */
export function useOptionSources(version: unknown): OptionSources | null {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [sources, setSources] = useState<OptionSources | null>(null);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void Promise.all([loadLibrary(), fetchSwappedAway(userId), fetchFoodPreferences(userId)]).then(
      ([lib, away, prefs]) => active && setSources({ library: lib, swappedAway: away, likes: [...namesOf(prefs, 'like'), ...namesOf(prefs, 'favourite')], avoids: namesOf(prefs, 'avoid') }),
      () => active && setSources(null),
    );
    return () => {
      active = false;
    };
  }, [userId, version]);
  return sources;
}

export type SlotOptionsInput = Omit<MealOptionsInput, 'library' | 'swappedAway' | 'seed' | 'likes' | 'avoids'>;

/** The ranked options for one slot, the same function for Today and Nutrition. */
export function optionsForSlot(sources: OptionSources | null, userId: string | undefined, input: SlotOptionsInput, limit?: number): MealOption[] {
  if (!sources) return [];
  return mealOptions({ ...input, library: sources.library, swappedAway: sources.swappedAway, likes: sources.likes, avoids: sources.avoids, seed: userId, limit });
}

/** Where a slot sits in the plan job's result, to read the alternatives the plan generator stored for it. */
export interface StoredSlot {
  /** `generation_jobs.result` of the nutrition plan (it holds `alternatives` when the generator stored them). */
  result: unknown;
  dayIndex: number;
  mealIndex: number;
}

/**
 * The options for one slot: the alternatives stored with the plan come first (re-checked against the person's current allergens
 * and diet), then the device's own ranking fills "See more". Old jobs have nothing stored, and a typed request always uses the
 * device, so both behave as before.
 */
export function slotOptions(sources: OptionSources | null, userId: string | undefined, input: SlotOptionsInput, stored: StoredSlot | undefined, limit?: number): MealOption[] {
  const device = optionsForSlot(sources, userId, input);
  if (!sources || !stored || input.request) return limit ? device.slice(0, limit) : device;
  const alternatives = (stored.result as { alternatives?: unknown } | null)?.alternatives;
  const fromPlan = storedOptions(alternatives, { day: stored.dayIndex, slot: stored.mealIndex }, sources.library, input.profile, [input.current.slug, ...(input.usedInDay ?? [])]);
  const merged = storedFirst(fromPlan, device);
  return limit ? merged.slice(0, limit) : merged;
}

/** A random id for a row the app inserts itself (so "Undo" can delete it without reading it back). */
export function newRowId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/[x]/g, () => Math.floor(Math.random() * 16).toString(16));
}
