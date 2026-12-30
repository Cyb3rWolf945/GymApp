import { isNetworkFailure, summarizeSubscription, type SubscriptionSummary, type Allergen, type Diet, type FoodPreference, type PreferenceKind, type JobRow, type PlanPriceRow, resolvePrices, type Currency, parseCurrency, type ShoppingRecipe, type PlanKind, type RecipeCandidate, PLAN_KINDS, deriveAllergens, expandEquipment, trainingSet, type EditableRecipe, type IngredientEditRow, type IngredientFacts } from '@gymapp/shared';
import { supabase } from '../supabase';
import { queueMealSwap } from './mealSwapQueue';

export async function fetchJobs(userId: string): Promise<JobRow[]> {
  const { data, error } = await supabase
    .from('generation_jobs')
    .select('id,kind,status,created_at,result,error,adapt_state,adapt_week')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []) as unknown as JobRow[];
}

/** The columns a plan cannot be built without, as saved on the server (own row, RLS). `null` = no row yet or not readable. */
export async function fetchSavedProfile(userId: string): Promise<{ sex: string | null; birth_date: string | null; height_cm: number | null; weight_kg: number | null } | null> {
  const { data, error } = await supabase.from('profiles').select('sex,birth_date,height_cm,weight_kg').eq('user_id', userId).maybeSingle();
  if (error) throw error; // a failed read is not the same as an empty profile
  return (data as { sex: string | null; birth_date: string | null; height_cm: number | null; weight_kg: number | null } | null) ?? null;
}

export type StartResult = 'started' | 'needs_trial' | 'error';

/** Ask the Edge Function for a plan. It returns the job already running for this kind, if any. */
export async function startGeneration(kind: PlanKind): Promise<StartResult> {
  const { error } = await supabase.functions.invoke('generate-plan', { body: { kind } });
  if (!error) return 'started';
  const status = (error as { context?: { status?: number } }).context?.status;
  return status === 403 ? 'needs_trial' : 'error';
}

export const START_KINDS = PLAN_KINDS;

export type UpdateStart = { result: 'started'; jobId: string } | { result: 'needs_upgrade' } | { result: 'error' };

/** "Update my plan": regenerate one kind through the same pipeline; the server keeps a diff on the new job. */
export async function startPlanUpdate(kind: PlanKind): Promise<UpdateStart> {
  const { data, error } = await supabase.functions.invoke('generate-plan', { body: { kind, update: true } });
  if (error) return (error as { context?: { status?: number } }).context?.status === 403 ? { result: 'needs_upgrade' } : { result: 'error' };
  const jobId = (data as { jobId?: string } | null)?.jobId;
  return jobId ? { result: 'started', jobId } : { result: 'error' };
}

/** "Go back" after an update: the new plan jobs are set aside and the previous plan is the current one again (RPC `revert_plan_update`). */
export async function revertPlanUpdate(jobIds: readonly string[]): Promise<boolean> {
  const { error } = await supabase.rpc('revert_plan_update', { p_job_ids: [...jobIds] } as never);
  return !error;
}

export interface MemoryFact {
  id: string;
  fact: string;
  created_at: string;
}

/** What the AI remembers about the user (own rows, RLS). */
export async function fetchMemoryFacts(userId: string): Promise<MemoryFact[]> {
  const { data, error } = await supabase
    .from('memory_facts')
    .select('id,fact,created_at')
    .eq('user_id', userId)
    .eq('obsolete', false)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as MemoryFact[];
}

export async function deleteMemoryFact(userId: string, id: string): Promise<boolean> {
  const { error } = await supabase.from('memory_facts').delete().eq('id', id).eq('user_id', userId);
  return !error;
}

/** Server-side answer (`my_access` RPC) to "may this user use this feature?". */
export async function fetchAccess(feature: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('my_access', { p_feature: feature } as never);
  return !error && data === true;
}

// ---------- meal drafts: meals the user asked for that no library recipe matched. Own rows (RLS), read like recipes by slug.

export interface DraftRow {
  slug: string;
  name: string;
  instructions: string | null;
  diet: Diet;
  allergens: Allergen[];
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  meal_types: string[] | null;
  items: { name: string; grams: number; category: string | null }[];
}
const DRAFT_COLUMNS = 'slug,name,instructions,diet,allergens,kcal,protein_g,carbs_g,fat_g,items';

/** The user's drafts (all of them, or those with these slugs). Never throws: a missing table or no connection means no drafts. */
export async function fetchMealDrafts(slugs?: readonly string[]): Promise<DraftRow[]> {
  const drafts = slugs?.filter((s) => s.startsWith('draft-'));
  if (drafts && drafts.length === 0) return [];
  try {
    const q = supabase.from('meal_drafts').select(DRAFT_COLUMNS);
    const { data, error } = await (drafts ? q.in('slug', drafts) : q.order('created_at', { ascending: false }).limit(50));
    if (error) return [];
    return ((data ?? []) as unknown as DraftRow[]).map((r) => ({ ...r, kcal: Number(r.kcal), protein_g: Number(r.protein_g), carbs_g: Number(r.carbs_g), fat_g: Number(r.fat_g) }));
  } catch {
    return [];
  }
}

/** A draft as a library recipe: the same shape, so the swap options, the plan and the checks treat it like any recipe. */
export const draftCandidate = (d: DraftRow): RecipeCandidate => ({
  slug: d.slug,
  name: d.name,
  diet: d.diet,
  kcal: d.kcal,
  protein_g: d.protein_g,
  carbs_g: d.carbs_g,
  fat_g: d.fat_g,
  allergens: d.allergens ?? [],
  meal_types: d.meal_types ?? [],
  ingredients: [...d.items].sort((a, b) => b.grams - a.grams).map((i) => i.name),
}) as RecipeCandidate;

export type MealDraftResult =
  | { status: 'ok'; slug: string; name: string }
  | { status: 'no_plan' | 'limit' | 'blocked' | 'no_result' | 'bad_request' | 'error'; message: string | null };

/** Ask the `meal-draft` function for a meal built from our ingredients. Never throws; `message` is the server's own sentence when it sent one. */
export async function requestMealDraft(request: string, slotName: string, slotKcal: number): Promise<MealDraftResult> {
  const { data, error } = await supabase.functions.invoke('meal-draft', { body: { request, slotName, slotKcal } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const message = ctx ? (((await ctx.json().catch(() => null)) as { error?: string } | null)?.error ?? null) : null;
    const status = ctx?.status;
    if (status === 402) return { status: 'no_plan', message };
    if (status === 429) return { status: 'limit', message };
    if (status === 451) return { status: 'blocked', message };
    if (status === 422) return { status: 'no_result', message };
    if (status === 400) return { status: 'bad_request', message };
    return { status: 'error', message: null };
  }
  const draft = (data as { draft?: { slug?: string; name?: string } } | null)?.draft;
  return draft?.slug && draft.name ? { status: 'ok', slug: draft.slug, name: draft.name } : { status: 'error', message: null };
}

/** Catalog names (and equipment) for the slugs in a plan. */
export async function fetchCatalogNames(exerciseSlugs: string[], recipeSlugs: string[]) {
  const [ex, rc] = await Promise.all([
    exerciseSlugs.length ? supabase.from('exercises').select('slug,name,equipment').in('slug', exerciseSlugs) : { data: [] },
    recipeSlugs.length ? supabase.from('recipes').select('slug,name,diet,kcal,protein_g,carbs_g,fat_g').in('slug', recipeSlugs) : { data: [] },
  ]);
  const exerciseNames = new Map(((ex.data ?? []) as { slug: string; name: string; equipment: string | null }[]).map((e) => [e.slug, e.name]));
  const exerciseBodyweight = new Map(((ex.data ?? []) as { slug: string; equipment: string | null }[]).map((e) => [e.slug, e.equipment === 'bodyweight']));
  const recipes = ((rc.data ?? []) as Omit<RecipeCandidate, 'allergens'>[]).map((r) => ({ ...r, allergens: [] })) as RecipeCandidate[];
  // Meals the user asked for (drafts) are recipes too.
  recipes.push(...(await fetchMealDrafts(recipeSlugs)).map(draftCandidate));
  return { exerciseNames, exerciseBodyweight, recipes };
}

export interface SwapOption {
  slug: string;
  name: string;
  equipment: string | null;
  level: string;
}

/** Deterministic alternatives from the library (same primary muscle, your equipment, no contraindications). */
export async function fetchSwapOptions(
  slug: string,
  profile: { equipment: string[]; contraindications: string[]; level: string },
  excludeSlugs: string[],
): Promise<SwapOption[]> {
  const { data, error } = await supabase.rpc('swap_candidates', {
    p_slug: slug,
    p_equipment: expandEquipment(profile.equipment),
    p_contraindications: profile.contraindications,
    p_level: profile.level,
    p_exclude: excludeSlugs,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as SwapOption[];
}

/** Record a swap (own row, RLS). The plan view applies it on top of the generated plan. Returns its id (for Undo), or null. */
export async function recordSwap(userId: string, jobId: string, dayIndex: number, fromSlug: string, toSlug: string): Promise<string | null> {
  const id = newSwapId();
  const { error } = await supabase.from('plan_swaps').insert({ id, user_id: userId, job_id: jobId, day_index: dayIndex, from_slug: fromSlug, to_slug: toSlug } as never);
  return error ? null : id;
}

export async function deleteSwap(id: string): Promise<boolean> {
  const { error } = await supabase.from('plan_swaps').delete().eq('id', id);
  return !error;
}

const newSwapId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 3) | 8).toString(16);
      });

/** Add or remove an exercise from the person's saved ones, on their own profile row (RLS: `user_id = auth.uid()`). */
export async function setExerciseSaved(userId: string, slug: string, saved: boolean): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('onboarding').eq('user_id', userId).maybeSingle();
  if (error || !data) return false;
  const stored = ((data as { onboarding?: unknown }).onboarding ?? {}) as Record<string, unknown>;
  const list = Array.isArray(stored.savedExercises) ? (stored.savedExercises as string[]).filter((x) => x !== slug) : [];
  const { error: e } = await supabase.from('profiles').update({ onboarding: { ...stored, savedExercises: saved ? [...list, slug] : list } } as never).eq('user_id', userId);
  return !e;
}

export async function fetchExerciseSaved(userId: string, slug: string): Promise<boolean> {
  const { data } = await supabase.from('profiles').select('onboarding').eq('user_id', userId).maybeSingle();
  const list = (data as { onboarding?: { savedExercises?: unknown } } | null)?.onboarding?.savedExercises;
  return Array.isArray(list) && list.includes(slug);
}

type IngredientJoin = { grams: number; ingredients: { name: string; allergens: string[] } | null }[];
type LibraryJoin = { grams?: number; ingredients: { name: string; allergens: string[] } | null }[];

/** All recipes with allergens derived from their ingredients: the pool for "Swap meal". */
export async function fetchRecipeLibrary(): Promise<RecipeCandidate[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('slug,name,diet,kcal,protein_g,carbs_g,fat_g,meal_types,prep_minutes,cost_tier,recipe_ingredients(grams,ingredients(name,allergens))');
  if (error) throw error;
  const drafts = (await fetchMealDrafts()).map(draftCandidate);
  return [...((data ?? []) as unknown as (Omit<RecipeCandidate, 'allergens' | 'ingredients'> & { recipe_ingredients: LibraryJoin })[]).map(({ recipe_ingredients, ...r }) => {
    const rows = (recipe_ingredients ?? []).filter((i) => i.ingredients);
    return {
      ...r,
      allergens: deriveAllergens(rows.map((i) => ({ allergens: i.ingredients!.allergens ?? [] }))),
      // Biggest first: the first one is the recipe's main ingredient (used for variety in the options).
      ingredients: [...rows].sort((a, b) => Number(b.grams ?? 0) - Number(a.grams ?? 0)).map((i) => i.ingredients!.name),
    };
  }), ...drafts];
}

export interface RecipeDetail {
  slug: string;
  name: string;
  instructions: string | null;
  prep_minutes?: number | null;
  servings: number;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  allergens: Allergen[];
  ingredients: { name: string; grams: number }[];
}

export async function fetchRecipeDetail(slug: string): Promise<RecipeDetail | null> {
  const { data, error } = await supabase
    .from('recipes')
    .select('slug,name,instructions,prep_minutes,servings,kcal,protein_g,carbs_g,fat_g,recipe_ingredients(grams,ingredients(name,allergens))')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const [d] = await fetchMealDrafts([slug]);
    return d ? { slug: d.slug, name: d.name, instructions: d.instructions, servings: 1, kcal: d.kcal, protein_g: d.protein_g, carbs_g: d.carbs_g, fat_g: d.fat_g, allergens: d.allergens ?? [], ingredients: [...d.items].sort((a, b) => b.grams - a.grams).map((i) => ({ name: i.name, grams: i.grams })) } : null;
  }
  const { recipe_ingredients, ...r } = data as unknown as Omit<RecipeDetail, 'allergens' | 'ingredients'> & { recipe_ingredients: IngredientJoin };
  const rows = (recipe_ingredients ?? []).filter((i) => i.ingredients);
  return {
    ...r,
    allergens: deriveAllergens(rows.map((i) => ({ allergens: i.ingredients!.allergens ?? [] }))),
    ingredients: rows.map((i) => ({ name: i.ingredients!.name, grams: Number(i.grams) })).sort((a, b) => b.grams - a.grams),
  };
}

/** Record a meal swap (own row, RLS). It is the signal for memory; the plan view applies it on top of the generated plan. */
/**
 * Record a swap, or, with no connection, put it in the queue on the device and say so: `queued` shows the choice straight away and sends it
 * later. `failed` is a refusal or an error that retrying would not fix.
 */
export async function recordMealSwapOrQueue(userId: string, jobId: string, dayIndex: number, mealIndex: number, fromSlug: string, toSlug: string, portions: number | undefined, id: string): Promise<'saved' | 'queued' | 'failed'> {
  const { error } = await supabase.from('meal_swaps').insert({ id, user_id: userId, job_id: jobId, day_index: dayIndex, meal_index: mealIndex, from_slug: fromSlug, to_slug: toSlug, ...(portions ? { portions } : {}) } as never);
  if (!error) return 'saved';
  if (!isNetworkFailure(error as { message?: string; status?: number })) return 'failed';
  await queueMealSwap({ id, userId, jobId, dayIndex, mealIndex, fromSlug, toSlug, portions: portions ?? null, createdAt: new Date().toISOString() });
  return 'queued';
}

export async function recordMealSwap(userId: string, jobId: string, dayIndex: number, mealIndex: number, fromSlug: string, toSlug: string, portions?: number, id?: string): Promise<boolean> {
  const { error } = await supabase.from('meal_swaps').insert({ ...(id ? { id } : {}), user_id: userId, job_id: jobId, day_index: dayIndex, meal_index: mealIndex, from_slug: fromSlug, to_slug: toSlug, ...(portions ? { portions } : {}) } as never);
  return !error;
}

/** Undo a meal swap: drop its row (own row, RLS), so the slot shows the previous meal again. */
export async function deleteMealSwap(id: string): Promise<boolean> {
  const { error } = await supabase.from('meal_swaps').delete().eq('id', id);
  return !error;
}

/** Recipes the user swapped away from before (for the soft filters of the options). */
export async function fetchSwappedAway(userId: string): Promise<string[]> {
  const { data } = await supabase.from('meal_swaps').select('from_slug,to_slug').eq('user_id', userId);
  // A swap of a recipe for itself is a portions change, not "swapped away".
  return [...new Set(((data ?? []) as { from_slug: string; to_slug: string }[]).filter((r) => r.from_slug !== r.to_slug).map((r) => r.from_slug))];
}

/** The user's liked foods, foods to avoid and favourite meals (own rows, RLS). */
export async function fetchFoodPreferences(userId: string): Promise<FoodPreference[]> {
  const { data } = await supabase.from('food_preferences').select('id,kind,name').eq('user_id', userId).order('created_at');
  return (data ?? []) as FoodPreference[];
}
export async function addFoodPreference(userId: string, kind: PreferenceKind, name: string): Promise<FoodPreference | null> {
  const { data, error } = await supabase.from('food_preferences').insert({ user_id: userId, kind, name } as never).select('id,kind,name').single();
  return error ? null : (data as FoodPreference);
}
export async function deleteFoodPreference(id: string): Promise<boolean> {
  const { error } = await supabase.from('food_preferences').delete().eq('id', id);
  return !error;
}
/** Ingredient names, for the suggestions while typing a food. */
export async function fetchIngredientNames(): Promise<string[]> {
  const { data } = await supabase.from('ingredients').select('name').order('name');
  return ((data ?? []) as { name: string }[]).map((r) => r.name);
}

/** Recipes with their ingredients (grams for the whole recipe), for the shopping list. */
export async function fetchShoppingRecipes(slugs: string[]): Promise<Map<string, ShoppingRecipe>> {
  if (!slugs.length) return new Map();
  const { data, error } = await supabase
    .from('recipes')
    .select('slug,servings,recipe_ingredients(grams,ingredients(name,category))')
    .in('slug', slugs);
  if (error) throw error;
  type Row = { slug: string; servings: number; recipe_ingredients: { grams: number; ingredients: { name: string; category: string | null } | null }[] };
  const found = new Map<string, ShoppingRecipe>(
    ((data ?? []) as unknown as Row[]).map((r) => [
      r.slug,
      {
        servings: r.servings,
        ingredients: (r.recipe_ingredients ?? []).filter((i) => i.ingredients).map((i) => ({ name: i.ingredients!.name, category: i.ingredients!.category, grams: Number(i.grams) })),
      },
    ]),
  );
  for (const d of await fetchMealDrafts(slugs.filter((x) => !found.has(x)))) found.set(d.slug, { servings: 1, ingredients: d.items.map((i) => ({ name: i.name, category: i.category, grams: i.grams })) });
  return found;
}

export async function fetchCheckedItems(jobId: string): Promise<string[]> {
  const { data, error } = await supabase.from('shopping_list_items').select('label').eq('job_id', jobId).eq('checked', true);
  if (error) throw error;
  return ((data ?? []) as { label: string }[]).map((r) => r.label);
}

export async function setItemChecked(userId: string, jobId: string, label: string, grams: number, checked: boolean): Promise<boolean> {
  const { error } = await supabase
    .from('shopping_list_items')
    .upsert({ user_id: userId, job_id: jobId, label, grams, checked } as never, { onConflict: 'user_id,job_id,label' });
  return !error;
}

export async function clearCheckedItems(jobId: string): Promise<boolean> {
  const { error } = await supabase.from('shopping_list_items').update({ checked: false } as never).eq('job_id', jobId).eq('checked', true);
  return !error;
}

export interface PaywallData {
  /** Every active price row, in every currency; the picker resolves one set with `resolvePrices(rows, userId, currency)`. */
  rows: PlanPriceRow[];
  /** Subscription is past due: show the "update your payment method" banner. */
  pastDue: boolean;
  /** The Stripe billing currency of the account, when it has one (it cannot change). */
  locked: Currency | null;
  /** The currency saved on the profile. */
  saved: Currency | null;
}

const PRICE_COLUMNS = 'lookup_key,tier,interval,cents,variant,stripe_price_id,active,currency';

/** Prices from `plan_prices` (USD and EUR), plus the billing state for the banner and the currency lock. */
export async function fetchPaywall(userId: string): Promise<PaywallData> {
  const [prices, ent, profile] = await Promise.all([
    supabase.from('plan_prices').select(PRICE_COLUMNS),
    supabase.from('entitlements').select('status,currency').eq('user_id', userId).maybeSingle(),
    supabase.from('profiles').select('currency').eq('user_id', userId).maybeSingle(),
  ]);
  if (prices.error) throw prices.error;
  const e = ent.data as { status?: string; currency?: string | null } | null;
  return {
    rows: (prices.data ?? []) as unknown as PlanPriceRow[],
    pastDue: e?.status === 'past_due',
    locked: parseCurrency(e?.currency),
    saved: parseCurrency((profile.data as { currency?: string | null } | null)?.currency),
  };
}

/** Remembers the chosen currency on the profile (best effort: the device copy is what the next visit reads first). */
export async function saveCurrency(userId: string, currency: Currency): Promise<void> {
  await supabase.from('profiles').update({ currency } as never).eq('user_id', userId);
}

export type CheckoutResult = { url: string } | { error: string; locked?: Currency };

/** Stripe Checkout (web) from the Edge Function. The server validates the currency and may refuse it (a locked account). */
export async function startCheckout(priceKey: string, currency: Currency, founding = false, returnTo?: 'account_modal'): Promise<CheckoutResult | null> {
  const { data, error } = await supabase.functions.invoke('stripe-checkout', { body: { priceKey, currency, founding, ...(returnTo ? { returnTo } : {}) } });
  if (error) {
    // A refusal (409 "Your account bills in EUR.") carries its reason in the response body.
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    const b = body as { error?: string; locked?: string } | null;
    return b?.error ? { error: b.error, locked: parseCurrency(b.locked) ?? undefined } : null;
  }
  const url = (data as { url?: string } | null)?.url;
  return url ? { url } : null;
}
export async function openPortal(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('stripe-portal', { body: {} });
  return error ? null : ((data as { url?: string } | null)?.url ?? null);
}

/** The default price set in a currency, readable without an account (`plan_prices` is public): for the "Plans from X a month" line before sign-up. */
export async function fetchPublicPrices(currency: Currency = 'usd'): Promise<PlanPriceRow[]> {
  const { data, error } = await supabase.from('plan_prices').select(PRICE_COLUMNS);
  if (error) throw error;
  return resolvePrices((data ?? []) as unknown as PlanPriceRow[], '', currency).prices;
}

/** The signed-in user's own subscription (own row, RLS), for Settings. */
export async function fetchMySubscription(userId: string): Promise<SubscriptionSummary> {
  const { data, error } = await supabase.from('entitlements').select('tier,status').eq('user_id', userId).maybeSingle();
  return summarizeSubscription(error ? null : (data as { tier?: string; status?: string } | null));
}

/** True when the signed-in user already has an active (or trialing) subscription. Own row, RLS. */
export async function fetchHasPaidPlan(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('entitlements').select('status').eq('user_id', userId).maybeSingle();
  if (error) return false;
  const status = (data as { status?: string } | null)?.status;
  return status === 'active' || status === 'trialing';
}

/**
 * Save the user's own workout schedule on their own profile row (RLS: `user_id = auth.uid()`): the order of the workouts
 * over the week, and the weekdays they train on (the preferred days, so the check-in and reminders follow it).
 */
export async function saveWorkoutSchedule(userId: string, schedule: readonly string[]): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('onboarding').eq('user_id', userId).maybeSingle();
  if (error || !data) return false;
  const stored = ((data as { onboarding?: unknown }).onboarding ?? {}) as Record<string, unknown>;
  const onboarding = { ...stored, workoutSchedule: [...schedule], preferredDays: trainingSet(schedule as never) };
  const { error: e } = await supabase.from('profiles').update({ onboarding } as never).eq('user_id', userId);
  return !e;
}

/** Save this week's moved or skipped workouts on the person's own profile row (RLS: `user_id = auth.uid()`). */
export async function saveWeekPlan(userId: string, weekPlan: object): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('onboarding').eq('user_id', userId).maybeSingle();
  if (error || !data) return false;
  const stored = ((data as { onboarding?: unknown }).onboarding ?? {}) as Record<string, unknown>;
  const { error: e } = await supabase.from('profiles').update({ onboarding: { ...stored, weekPlan } } as never).eq('user_id', userId);
  return !e;
}

/** Save new sets and reps for an exercise of the plan (own row, RLS). The plan view applies the newest one; returns its id (for Undo) or null. */
export async function saveExerciseEdit(userId: string, jobId: string, dayIndex: number, slug: string, sets: number, repsMin: number, repsMax: number): Promise<string | null> {
  const { data, error } = await supabase
    .from('exercise_edits')
    .insert({ user_id: userId, job_id: jobId, day_index: dayIndex, exercise_slug: slug, sets, reps_min: repsMin, reps_max: repsMax } as never)
    .select('id')
    .single();
  return error || !data ? null : String((data as { id: string }).id);
}

/** Undo an edit: delete that row, so the exercise is back to what it was. */
export async function deleteExerciseEdit(id: string): Promise<boolean> {
  const { error } = await supabase.from('exercise_edits').delete().eq('id', id);
  return !error;
}

/** Every ingredient with its category, allergens and macros per 100 g: the catalog for "Edit ingredients". */
export async function fetchIngredientFacts(): Promise<IngredientFacts[]> {
  const { data, error } = await supabase.from('ingredients').select('name,category,allergens,kcal_per_100g,protein_per_100g,carbs_per_100g,fat_per_100g').order('name');
  if (error) throw error;
  return ((data ?? []) as unknown as (Omit<IngredientFacts, 'allergens'> & { allergens: string[] | null })[]).map((r) => ({
    ...r,
    allergens: r.allergens ?? [],
    kcal_per_100g: r.kcal_per_100g === null ? null : Number(r.kcal_per_100g),
    protein_per_100g: r.protein_per_100g === null ? null : Number(r.protein_per_100g),
    carbs_per_100g: r.carbs_per_100g === null ? null : Number(r.carbs_per_100g),
    fat_per_100g: r.fat_per_100g === null ? null : Number(r.fat_per_100g),
  }));
}

/** Library recipes with their macros and ingredient rows, to apply ingredient swaps to. */
export async function fetchEditableRecipes(slugs: string[]): Promise<Map<string, EditableRecipe>> {
  if (!slugs.length) return new Map();
  const { data, error } = await supabase
    .from('recipes')
    .select('slug,name,servings,kcal,protein_g,carbs_g,fat_g,recipe_ingredients(grams,ingredients(name,category))')
    .in('slug', slugs);
  if (error) throw error;
  type Row = { slug: string; name: string; servings: number; kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; recipe_ingredients: { grams: number; ingredients: { name: string; category: string | null } | null }[] };
  const editable = new Map<string, EditableRecipe>(
    ((data ?? []) as unknown as Row[]).map((r) => [
      r.slug,
      {
        slug: r.slug,
        name: r.name,
        servings: Math.max(1, Number(r.servings) || 1),
        kcal: Number(r.kcal ?? 0),
        protein_g: Number(r.protein_g ?? 0),
        carbs_g: Number(r.carbs_g ?? 0),
        fat_g: Number(r.fat_g ?? 0),
        ingredients: (r.recipe_ingredients ?? []).filter((i) => i.ingredients).map((i) => ({ name: i.ingredients!.name, category: i.ingredients!.category, grams: Number(i.grams) })),
      },
    ]),
  );
  for (const d of await fetchMealDrafts(slugs.filter((x) => !editable.has(x)))) {
    editable.set(d.slug, { slug: d.slug, name: d.name, servings: 1, kcal: d.kcal, protein_g: d.protein_g, carbs_g: d.carbs_g, fat_g: d.fat_g, ingredients: d.items.map((it) => ({ name: it.name, category: it.category, grams: it.grams })) });
  }
  return editable;
}

/** The user's ingredient swaps for a nutrition plan job (own rows, RLS). */
export async function fetchIngredientEdits(jobId: string): Promise<IngredientEditRow[]> {
  const { data } = await supabase.from('meal_ingredient_edits').select('day_index,meal_index,recipe_slug,from_ingredient,to_ingredient,created_at').eq('job_id', jobId);
  return (data ?? []) as IngredientEditRow[];
}

/** Save an ingredient swap for a meal; returns the row id (for Undo) or null. */
export async function saveIngredientEdit(userId: string, jobId: string, dayIndex: number, mealIndex: number, recipeSlug: string, from: string, to: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('meal_ingredient_edits')
    .insert({ user_id: userId, job_id: jobId, day_index: dayIndex, meal_index: mealIndex, recipe_slug: recipeSlug, from_ingredient: from, to_ingredient: to } as never)
    .select('id')
    .single();
  return error || !data ? null : String((data as { id: string }).id);
}

export async function deleteIngredientEdit(id: string): Promise<boolean> {
  const { error } = await supabase.from('meal_ingredient_edits').delete().eq('id', id);
  return !error;
}
