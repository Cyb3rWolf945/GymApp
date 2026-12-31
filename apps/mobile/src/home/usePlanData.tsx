import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  type Allergen, type Diet, type JobRow, type MealSwapRow, type Macros, applyMealSwaps, overlayPending, type RecipeCandidate, type SwapRow, type Weekday, WorkoutPlanSchema, applySwaps, applyExerciseEdits, type ExerciseEditRow, applyIngredientEdits, baseSlug, repairNutritionPlan, type ShoppingRecipe, buildPlanInputs, latestJobs,
} from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { onPlanChanged } from './planVersion';
import { usePendingSwaps } from '../plan/mealSwapQueue';
import { getRecipeLibrary } from './useMealOptions';
import { fetchCatalogNames, fetchEditableRecipes, fetchIngredientEdits, fetchIngredientFacts, fetchJobs } from '../plan/api';
import { supabase } from '../supabase';

export interface PlanData {
  workoutResult: unknown;
  nutritionResult: unknown;
  exerciseNames: Map<string, string>;
  /** True when the catalog says the exercise needs no equipment (bodyweight). */
  exerciseBodyweight: Map<string, boolean>;
  recipes: RecipeCandidate[];
  /** Meals with an ingredient swapped have their own (virtual) recipe: its ingredients, for the shopping list. */
  shoppingOverrides: Map<string, ShoppingRecipe>;
  preferredDays: Weekday[];
  /** The user's own order of workouts over the week, when they edited it (plan day i on weekday i). */
  workoutSchedule: Weekday[] | null;
  /** This week's moved or skipped workouts, as saved (checked by `parseWeekPlan`). */
  weekPlan: unknown;
  /** When the account was made: no day before it counts as missed. */
  memberSince: string | null;
  /** The name to greet with. */
  displayName: string | null;
  /** Calorie/macro targets from the calc lib, when the profile is complete. */
  targets: { training: Macros; rest: Macros } | null;
  /** The workout job the plan comes from (swaps are recorded against it). */
  workoutJobId: string;
  /** What the swap candidates must respect. */
  swapProfile: { equipment: string[]; contraindications: string[]; level: string };
  /** The nutrition job the meal plan comes from (meal swaps are recorded against it). */
  nutritionJobId: string;
  /** Hard constraints for meal swaps. */
  mealProfile: { diet: Diet; allergens: Allergen[]; dislikes: string[]; cookingMinutes?: number; budget?: 'low' | 'medium' | 'high' };
}

export type PlanState =
  | { status: 'loading' }
  | { status: 'error' }
  /** No generated plan yet. `hasJobs` false = brand-new account. */
  | { status: 'empty'; hasJobs: boolean }
  | { status: 'ready'; data: PlanData };

interface Ctx {
  state: PlanState;
  reload: () => void;
}
const PlanContext = createContext<Ctx>({ state: { status: 'loading' }, reload: () => {} });
export const usePlanData = (): Ctx => useContext(PlanContext);

const slugsOf = (result: unknown, pick: (plan: Record<string, unknown>) => string[]): string[] => {
  const plan = (result as { plan?: Record<string, unknown> } | null | undefined)?.plan;
  return plan ? pick(plan) : [];
};

export function PlanDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<PlanState>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => onPlanChanged(reload), [reload]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    // Keep showing the current plan while a refresh runs.
    setState((cur) => (cur.status === 'ready' ? cur : { status: 'loading' }));
    void (async () => {
      try {
        const rows = await fetchJobs(user.id);
        const done = rows.filter((r) => r.status === 'done');
        const jobs = latestJobs(done);
        if (!jobs.workout_plan || !jobs.nutrition_plan) return active && setState({ status: 'empty', hasJobs: rows.some((r) => r.status !== 'failed') });
        // A new job can be done but unreadable (an older template with a long rationale, a changed limit). Keep the app
        // usable: first try to repair the newest plan, then fall back to the newest readable plan of that kind.
        const readableWorkout = (job: JobRow) => WorkoutPlanSchema.safeParse((job.result as { plan?: unknown } | null)?.plan).success;
        const readableNutrition = (job: JobRow) => repairNutritionPlan((job.result as { plan?: unknown } | null)?.plan) !== null;
        const newest = [...done].filter((r) => r.adapt_state !== 'reverted').sort((a, b) => b.created_at.localeCompare(a.created_at));
        if (!readableWorkout(jobs.workout_plan)) jobs.workout_plan = newest.find((r) => r.kind === 'workout_plan' && readableWorkout(r)) ?? jobs.workout_plan;
        if (!readableNutrition(jobs.nutrition_plan)) jobs.nutrition_plan = newest.find((r) => r.kind === 'nutrition_plan' && readableNutrition(r)) ?? jobs.nutrition_plan;
        if (!readableWorkout(jobs.workout_plan) || !readableNutrition(jobs.nutrition_plan)) return active && setState({ status: 'empty', hasJobs: rows.some((r) => r.status !== 'failed') });

        // The user's swaps go on top of the generated plan.
        const { data: swapRows } = await supabase.from('plan_swaps').select('day_index,from_slug,to_slug,created_at').eq('job_id', jobs.workout_plan.id);
        // ...and then the sets and reps they changed.
        const { data: editRows } = await supabase.from('exercise_edits').select('day_index,exercise_slug,sets,reps_min,reps_max,created_at').eq('job_id', jobs.workout_plan.id);
        const parsedPlan = WorkoutPlanSchema.safeParse((jobs.workout_plan.result as { plan?: unknown } | null)?.plan);
        const workoutResult = parsedPlan.success
          ? { ...(jobs.workout_plan.result as object), plan: applyExerciseEdits(applySwaps(parsedPlan.data, (swapRows ?? []) as SwapRow[]), (editRows ?? []) as ExerciseEditRow[]) }
          : jobs.workout_plan.result;

        const { data: mealSwapRows } = await supabase.from('meal_swaps').select('id,day_index,meal_index,from_slug,to_slug,portions,created_at').eq('job_id', jobs.nutrition_plan.id);
        const parsedNutrition = repairNutritionPlan((jobs.nutrition_plan.result as { plan?: unknown } | null)?.plan);
        const afterSwaps = parsedNutrition ? applyMealSwaps(parsedNutrition, (mealSwapRows ?? []) as MealSwapRow[]) : null;
        let nutritionResult: unknown = afterSwaps ? { ...(jobs.nutrition_plan.result as object), plan: afterSwaps } : jobs.nutrition_plan.result;

        const exerciseSlugs = slugsOf(workoutResult, (p) =>
          ((p.days as { exercises?: { exerciseSlug: string }[] }[]) ?? []).flatMap((d) => (d.exercises ?? []).map((e) => e.exerciseSlug)));
        const recipeSlugs = slugsOf(nutritionResult, (p) =>
          ((p.days as { meals?: { recipeSlug: string }[] }[]) ?? []).flatMap((d) => (d.meals ?? []).map((m) => m.recipeSlug)));
        const [{ exerciseNames, exerciseBodyweight, recipes: baseRecipes }, profile, ingredientRows] = await Promise.all([
          fetchCatalogNames([...new Set(exerciseSlugs)], [...new Set(recipeSlugs)]),
          supabase.from('profiles').select('sex,birth_date,height_cm,weight_kg,experience,onboarding,created_at,display_name').eq('user_id', user.id).maybeSingle(),
          fetchIngredientEdits(jobs.nutrition_plan.id),
        ]);
        let recipes = baseRecipes;
        const shoppingOverrides = new Map<string, ShoppingRecipe>();
        // The ingredients the user swapped in a meal: each edited meal gets its own recipe, so totals and the shopping list follow.
        if (afterSwaps && ingredientRows.length > 0) {
          const ob0 = (profile.data?.onboarding ?? {}) as { diet?: Diet; allergens?: Allergen[] };
          const [editable, facts] = await Promise.all([fetchEditableRecipes([...new Set(ingredientRows.map((r) => r.recipe_slug))]), fetchIngredientFacts()]);
          const applied = applyIngredientEdits(afterSwaps, ingredientRows, editable, new Map(facts.map((f) => [f.name.toLowerCase(), f])), { diet: ob0.diet ?? 'omnivore', allergens: ob0.allergens ?? [] });
          nutritionResult = { ...(jobs.nutrition_plan.result as object), plan: applied.plan };
          recipes = [
            ...baseRecipes,
            ...applied.virtual.map((v) => ({ slug: v.slug, name: v.name, diet: baseRecipes.find((b) => b.slug === baseSlug(v.slug))?.diet ?? 'omnivore', kcal: v.kcal, protein_g: v.protein_g, carbs_g: v.carbs_g, fat_g: v.fat_g, allergens: [] as string[] })),
          ] as RecipeCandidate[];
          for (const [k, v] of applied.shopping) shoppingOverrides.set(k, v);
        }

        let targets: PlanData['targets'] = null;
        let preferredDays: Weekday[] = [];
        let workoutSchedule: Weekday[] | null = null;
        const row = profile.data as { created_at?: string; display_name?: string | null } | null;
        const weekPlan = (profile.data?.onboarding as { weekPlan?: unknown } | null)?.weekPlan ?? null;
        const swapProfile: PlanData['swapProfile'] = { equipment: ['bodyweight'], contraindications: [], level: 'beginner' };
        const mealProfile: PlanData['mealProfile'] = { diet: 'omnivore', allergens: [], dislikes: [] };
        if (profile.data) {
          try {
            targets = buildPlanInputs(profile.data as never).targets;
          } catch {
            targets = null;
          }
          const ob = (profile.data.onboarding ?? {}) as { preferredDays?: Weekday[]; workoutSchedule?: Weekday[]; equipment?: string[]; contraindications?: string[]; diet?: Diet; allergens?: Allergen[]; dislikes?: string[]; cookingMinutes?: number; budget?: 'low' | 'medium' | 'high' };
          if (Array.isArray(ob.preferredDays)) preferredDays = ob.preferredDays;
          if (Array.isArray(ob.workoutSchedule)) workoutSchedule = ob.workoutSchedule;
          if (Array.isArray(ob.equipment) && ob.equipment.length) swapProfile.equipment = ob.equipment;
          if (Array.isArray(ob.contraindications)) swapProfile.contraindications = ob.contraindications;
          if (ob.diet) mealProfile.diet = ob.diet;
          if (Array.isArray(ob.allergens)) mealProfile.allergens = ob.allergens;
          if (Array.isArray(ob.dislikes)) mealProfile.dislikes = ob.dislikes;
          if (typeof ob.cookingMinutes === 'number') mealProfile.cookingMinutes = ob.cookingMinutes;
          if (ob.budget === 'low' || ob.budget === 'medium' || ob.budget === 'high') mealProfile.budget = ob.budget;
          if (profile.data.experience) swapProfile.level = profile.data.experience as string;
        }
        if (active) setState({ status: 'ready', data: { workoutResult, nutritionResult, exerciseNames, exerciseBodyweight, recipes, shoppingOverrides, preferredDays, workoutSchedule, weekPlan, memberSince: row?.created_at ?? null, displayName: row?.display_name ?? null, targets, workoutJobId: jobs.workout_plan.id, swapProfile, nutritionJobId: jobs.nutrition_plan.id, mealProfile } });
      } catch {
        // A refresh that fails (no connection) keeps the plan that is on screen.
        if (active) setState((cur) => (cur.status === 'ready' ? cur : { status: 'error' }));
      }
    })();
    return () => {
      active = false;
    };
  }, [user, version]);

  // Swaps chosen with no connection are laid over the plan until they are sent (then the plan is read again).
  const pending = usePendingSwaps(reload);
  const [library, setLibrary] = useState<RecipeCandidate[]>([]);
  const waiting = state.status === 'ready' ? pending.filter((p) => p.jobId === state.data.nutritionJobId) : [];
  useEffect(() => {
    if (waiting.length > 0) void getRecipeLibrary().then(setLibrary, () => undefined);
  }, [waiting.length]);
  const shown = useMemo<PlanState>(() => {
    if (state.status !== 'ready' || waiting.length === 0) return state;
    const result = state.data.nutritionResult as { plan?: unknown } | null;
    const parsed = repairNutritionPlan(result?.plan);
    if (!parsed) return state;
    const known = new Set(state.data.recipes.map((r) => r.slug));
    const extra = library.filter((r) => waiting.some((w) => w.toSlug === r.slug) && !known.has(r.slug));
    return { status: 'ready', data: { ...state.data, nutritionResult: { ...result, plan: overlayPending(parsed, waiting, state.data.nutritionJobId) }, recipes: [...state.data.recipes, ...extra] } };
  }, [state, waiting, library]);
  const value = useMemo(() => ({ state: shown, reload }), [shown, reload]);
  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}
