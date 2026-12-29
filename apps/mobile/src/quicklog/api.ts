import { todayKey } from '../progress/api';
import { supabase } from '../supabase';
import { startOfDay, sumWater } from './logic';

/** Millilitres logged since local midnight (own rows, RLS). */
export async function fetchWaterToday(now = new Date()): Promise<number> {
  const { data, error } = await supabase.from('water_logs').select('ml').gte('logged_at', startOfDay(now));
  if (error) throw error;
  return sumWater((data ?? []) as { ml: number }[]);
}

/** Saves one glass; its id (for Undo), or null when it failed. */
export async function addWater(ml: number): Promise<string | null> {
  const { data, error } = await supabase.from('water_logs').insert({ ml } as never).select('id').single();
  return error ? null : ((data as { id: string } | null)?.id ?? null);
}

export async function deleteWater(id: string): Promise<boolean> {
  const { error } = await supabase.from('water_logs').delete().eq('id', id);
  return !error;
}

/** Puts today's weigh-in back to what it was before: the earlier reading, or no row at all. */
export async function todaysWeight(userId: string): Promise<number | null> {
  const { data } = await supabase.from('body_metrics').select('weight_kg').eq('user_id', userId).eq('measured_on', todayKey()).limit(1);
  const kg = ((data ?? []) as { weight_kg: number | null }[])[0]?.weight_kg;
  return kg === undefined || kg === null ? null : Number(kg);
}

export async function removeTodaysWeight(userId: string): Promise<boolean> {
  const { error } = await supabase.from('body_metrics').delete().eq('user_id', userId).eq('measured_on', todayKey());
  return !error;
}
