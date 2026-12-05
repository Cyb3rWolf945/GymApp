import type { FoodLog, FoodLogInsert, MacroProfile } from '@gymapp/shared';
import { supabase } from '../supabase';

const COLUMNS = 'id,logged_at,meal_slot,source,name,grams,kcal,protein_g,carbs_g,fat_g,food_ref';
const num = (v: unknown) => Number(v ?? 0);
const toLog = (r: Record<string, unknown>): FoodLog => ({
  id: String(r.id),
  logged_at: String(r.logged_at),
  meal_slot: r.meal_slot as FoodLog['meal_slot'],
  source: r.source as FoodLog['source'],
  name: String(r.name),
  grams: num(r.grams),
  kcal: num(r.kcal),
  protein_g: num(r.protein_g),
  carbs_g: num(r.carbs_g),
  fat_g: num(r.fat_g),
  food_ref: (r.food_ref as string | null) ?? null,
});

/** The user's own food logs between two instants, oldest first (RLS keeps it to their rows). */
export async function fetchFoodLogs(from: string, to: string): Promise<FoodLog[]> {
  const { data, error } = await supabase.from('food_logs').select(COLUMNS).gte('logged_at', from).lt('logged_at', to).order('logged_at');
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map(toLog);
}

/** Logs since an instant, newest first (to offer recent foods again). */
export async function fetchRecentFoodLogs(since: string): Promise<FoodLog[]> {
  const { data, error } = await supabase.from('food_logs').select(COLUMNS).gte('logged_at', since).order('logged_at', { ascending: false }).limit(200);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map(toLog);
}

export async function addFoodLogs(rows: FoodLogInsert[]): Promise<boolean> {
  const { error } = await supabase.from('food_logs').insert(rows as never);
  return !error;
}

export async function deleteFoodLog(id: string): Promise<boolean> {
  const { error } = await supabase.from('food_logs').delete().eq('id', id);
  return !error;
}

export interface IngredientHit {
  id: string;
  name: string;
  per100: MacroProfile;
}

/** Catalogue foods whose name contains the text (per-100 g facts included), for logging by hand. */
export async function searchIngredients(text: string): Promise<IngredientHit[]> {
  const q = text.replace(/[%_\\,()*]/g, ' ').trim();
  if (q.length < 2) return [];
  const { data, error } = await supabase
    .from('ingredients')
    .select('id,name,kcal_per_100g,protein_per_100g,carbs_per_100g,fat_per_100g')
    .ilike('name', `%${q}%`)
    .not('kcal_per_100g', 'is', null)
    .order('name')
    .limit(20);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id ?? r.name),
    name: String(r.name),
    per100: { kcal: num(r.kcal_per_100g), proteinG: num(r.protein_per_100g), carbsG: num(r.carbs_per_100g), fatG: num(r.fat_per_100g) },
  }));
}

export interface BarcodeProduct {
  name: string;
  brand?: string;
  kcal100: number;
  proteinG100: number;
  carbsG100: number;
  fatG100: number;
}
export type BarcodeResult =
  | { status: 'found'; product: BarcodeProduct }
  | { status: 'not_found' }
  | { status: 'invalid' }
  | { status: 'error' };

/** Ask the `barcode-lookup` function (Open Food Facts) about a barcode. Never throws. */
export async function lookupBarcodeRemote(barcode: string): Promise<BarcodeResult> {
  const { data, error } = await supabase.functions.invoke('barcode-lookup', { body: { barcode } });
  if (error) {
    // A 400 means the code is not a valid barcode; anything else is "try again".
    const status = (error as { context?: { status?: number } }).context?.status;
    return status === 400 ? { status: 'invalid' } : { status: 'error' };
  }
  const body = data as { found?: boolean; product?: BarcodeProduct } | null;
  if (body?.found && body.product) return { status: 'found', product: body.product };
  return body?.found === false ? { status: 'not_found' } : { status: 'error' };
}
