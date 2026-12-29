import type { FoodLog, FoodLogInsert, MacroProfile, ScannedItem } from '@gymapp/shared';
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

/** Saves the rows; the new ids (for Undo), or `null` when it failed. */
export async function addFoodLogs(rows: FoodLogInsert[]): Promise<string[] | null> {
  const { data, error } = await supabase.from('food_logs').insert(rows as never).select('id');
  return error ? null : ((data ?? []) as { id: string }[]).map((r) => r.id);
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

export type PhotoScanResult =
  | { status: 'ok'; items: ScannedItem[]; left: number }
  | { status: 'no_plan' | 'too_large' | 'bad_photo' | 'limit' | 'error'; message: string | null };

/**
 * Send one photo (base64, at most 1.5 MB) to the `scan-food` function: it names the foods and guesses the grams, and the calories come
 * from our catalogue. The photo is not kept. Never throws; `message` is the server's own sentence when it sent one.
 */
export async function scanPhotoRemote(base64: string): Promise<PhotoScanResult> {
  const { data, error } = await supabase.functions.invoke('scan-food', { body: { image: base64 } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const status = ctx?.status;
    const message = ctx ? (((await ctx.json().catch(() => null)) as { error?: string } | null)?.error ?? null) : null;
    if (status === 402) return { status: 'no_plan', message };
    if (status === 413) return { status: 'too_large', message };
    if (status === 400) return { status: 'bad_photo', message };
    if (status === 429) return { status: 'limit', message };
    return { status: 'error', message: null };
  }
  const body = data as { items?: ScannedItem[]; left?: number } | null;
  return Array.isArray(body?.items) ? { status: 'ok', items: body.items, left: body.left ?? 0 } : { status: 'error', message: null };
}
