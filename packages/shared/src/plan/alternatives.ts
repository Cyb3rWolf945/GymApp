import { z } from 'zod';
import { recipeProblems } from '../ai/validator.ts';
import type { RecipeCandidate } from '../ai/prompts.ts';
import type { NutritionPlan } from '../ai/schemas.ts';
import { INLINE_OPTIONS, type MealOption, type MealOptionsProfile, MAX_PORTIONS, MIN_PORTIONS, mealOptions } from './mealOptions.ts';

// E-67 follow-up (#278): the plan generator stores up to 3 ranked alternatives per meal slot next to the plan, in
// `generation_jobs.result.alternatives`. They are computed by `mealOptions`, the same function the app uses on the device,
// and only name recipes (slug and portions): kcal and protein are always recomputed from the recipe library when they are read.

const slug = z.string().min(1).max(80); // the same shape as `recipeSlug` in the plan schema

export const StoredOptionSchema = z.object({
  recipeSlug: slug,
  portions: z.number().min(MIN_PORTIONS).max(MAX_PORTIONS).multipleOf(MIN_PORTIONS),
});

export const StoredAlternativesSchema = z
  .array(
    z.object({
      day: z.number().int().min(0).max(6),
      slot: z.number().int().min(0).max(5),
      options: z.array(StoredOptionSchema).max(INLINE_OPTIONS),
    }),
  )
  .max(42);
export type StoredAlternatives = z.infer<typeof StoredAlternativesSchema>;

export interface AlternativesContext {
  profile: MealOptionsProfile;
  /** Every recipe that passed the SQL allergen and diet filter (not trimmed by taste). */
  library: readonly RecipeCandidate[];
  swappedAway?: readonly string[];
  likes?: readonly string[];
  avoids?: readonly string[];
  dislikeFacts?: readonly string[];
  /** One user, one tie-break. */
  seed?: string;
}

/**
 * Up to 3 ranked alternatives for every meal of the plan, with the same ranking as the device. Allergens and diet are applied by
 * `mealOptions` and never relaxed. The result is checked against `StoredAlternativesSchema`; an invalid result is dropped (`[]`),
 * and a slot whose recipe is not in the library gets no entry (the device computes it).
 */
export function buildAlternatives(plan: NutritionPlan, ctx: AlternativesContext): StoredAlternatives {
  const bySlug = new Map(ctx.library.map((r) => [r.slug, r]));
  const out: StoredAlternatives = [];
  plan.days.forEach((day, d) => {
    const inDay = day.meals.map((m) => m.recipeSlug);
    day.meals.forEach((meal, s) => {
      const cur = bySlug.get(meal.recipeSlug);
      if (!cur) return;
      const options = mealOptions({
        current: { slug: meal.recipeSlug, kcal: cur.kcal, portions: meal.portions, proteinG: cur.protein_g },
        slotName: meal.name,
        library: ctx.library,
        profile: ctx.profile,
        usedInDay: inDay,
        swappedAway: ctx.swappedAway,
        likes: ctx.likes,
        avoids: ctx.avoids,
        dislikeFacts: ctx.dislikeFacts,
        seed: ctx.seed,
        limit: INLINE_OPTIONS,
      });
      if (options.length > 0) out.push({ day: d, slot: s, options: options.map((o) => ({ recipeSlug: o.recipe.slug, portions: o.portions })) });
    });
  });
  const parsed = StoredAlternativesSchema.safeParse(out);
  return parsed.success ? parsed.data : [];
}

/**
 * The stored alternatives of one slot as options, or null when there are none to use (an old job, a slot without an entry, bad
 * data): the caller then computes them on the device. Each option is re-checked against the library and the person's CURRENT
 * allergens and diet, so a changed profile or a recipe change can never let an unsafe meal through; the current meal and the
 * meals already in the day are left out.
 */
export function storedOptions(
  stored: unknown,
  at: { day: number; slot: number },
  library: readonly RecipeCandidate[],
  profile: Pick<MealOptionsProfile, 'diet' | 'allergens'>,
  exclude: readonly string[] = [],
): MealOption[] | null {
  const parsed = StoredAlternativesSchema.safeParse(stored);
  if (!parsed.success) return null;
  const entry = parsed.data.find((e) => e.day === at.day && e.slot === at.slot);
  if (!entry) return null;
  const bySlug = new Map(library.map((r) => [r.slug, r]));
  const inputs = { diet: profile.diet, allergens: [...profile.allergens] } as Parameters<typeof recipeProblems>[1];
  const skip = new Set(exclude);
  const options: MealOption[] = [];
  for (const o of entry.options) {
    const r = bySlug.get(o.recipeSlug);
    if (!r || skip.has(r.slug) || !((r.kcal ?? 0) > 0)) continue;
    if (recipeProblems(r, inputs).length > 0) continue;
    options.push({ recipe: r, portions: o.portions, kcal: Math.round(r.kcal! * o.portions), proteinG: Math.round((r.protein_g ?? 0) * o.portions * 10) / 10 });
  }
  return options.length > 0 ? options : null;
}

/** Stored options first, then the device's own list for the rest ("See more"), without repeating a recipe. */
export function storedFirst(stored: readonly MealOption[] | null, device: readonly MealOption[]): MealOption[] {
  if (!stored || stored.length === 0) return [...device];
  const seen = new Set(stored.map((o) => o.recipe.slug));
  return [...stored, ...device.filter((o) => !seen.has(o.recipe.slug))];
}
