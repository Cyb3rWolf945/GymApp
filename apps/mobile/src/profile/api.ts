import { type PartialAnswers, answersFromProfile, planOutdatedBy, profileUpdateAfterEdit } from '@gymapp/shared';
import { supabase } from '../supabase';

/** The answers behind the profile: what onboarding stored in `profiles.onboarding`. `null` = could not load. */
export async function fetchProfileAnswers(userId: string): Promise<PartialAnswers | null> {
  const { data, error } = await supabase.from('profiles').select('onboarding').eq('user_id', userId).maybeSingle();
  if (error) return null;
  return answersFromProfile((data as { onboarding?: unknown } | null)?.onboarding);
}

/** The profile row's header facts: name and join date (null = no row yet or not readable). */
export interface ProfileHeader {
  displayName: string | null;
  createdAt: string | null;
  sex: string | null;
  heightCm: number | null;
  weightKg: number | null;
}

export async function fetchProfileHeader(userId: string): Promise<ProfileHeader | null> {
  const { data, error } = await supabase.from('profiles').select('display_name,created_at,sex,height_cm,weight_kg').eq('user_id', userId).maybeSingle();
  if (error) return null;
  const row = data as { display_name?: string | null; created_at?: string | null; sex?: string | null; height_cm?: number | null; weight_kg?: number | null } | null;
  return {
    displayName: row?.display_name ?? null,
    createdAt: row?.created_at ?? null,
    sex: row?.sex ?? null,
    heightCm: row?.height_cm === null || row?.height_cm === undefined ? null : Number(row.height_cm),
    weightKg: row?.weight_kg === null || row?.weight_kg === undefined ? null : Number(row.weight_kg),
  };
}

export type SaveResult = { ok: true; planOutdated: boolean } | { ok: false };

/**
 * Save an edit to the own profile row (RLS: `user_id = auth.uid()`), in the same shape onboarding writes.
 * `planOutdated` says whether the change affects the plan (everything except the units).
 */
export async function saveProfileEdit(userId: string, stored: PartialAnswers, edited: PartialAnswers): Promise<SaveResult> {
  let update;
  try {
    update = profileUpdateAfterEdit(stored, edited);
  } catch {
    return { ok: false };
  }
  // Keep what the answers don't know about (the week's schedule and changes, saved exercises): merge over the stored blob.
  const current = await supabase.from('profiles').select('onboarding').eq('user_id', userId).maybeSingle();
  if (current.error) return { ok: false };
  const raw = (current.data as { onboarding?: Record<string, unknown> } | null)?.onboarding ?? {};
  const { error } = await supabase.from('profiles').update({ ...update, onboarding: { ...raw, ...update.onboarding } } as never).eq('user_id', userId);
  if (error) return { ok: false };
  return { ok: true, planOutdated: planOutdatedBy(stored, { ...stored, ...edited }) };
}
