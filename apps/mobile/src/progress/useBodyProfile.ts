import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../supabase';

export interface BodyProfile {
  sex: string | null;
  heightCm: number | null;
  weightKg: number | null;
  /** From the quiz: where the person wants to get to. */
  targetWeightKg: number | null;
  goalType: string | null;
}

/** The profile fields that shape the 3D body (sex and height). Nothing until they load, so the figure starts at its default. */
export function useBodyProfile(): BodyProfile {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<BodyProfile>({ sex: null, heightCm: null, weightKg: null, targetWeightKg: null, goalType: null });
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void supabase
      .from('profiles')
      .select('sex,height_cm,weight_kg,onboarding')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        const row = data as { sex?: string | null; height_cm?: number | string | null; weight_kg?: number | string | null; onboarding?: { targetWeightKg?: unknown; goalType?: unknown } | null } | null;
        const target = row?.onboarding?.targetWeightKg;
        const goal = row?.onboarding?.goalType;
        if (active) {
          setProfile({
            sex: row?.sex ?? null,
            heightCm: row?.height_cm == null ? null : Number(row.height_cm),
            weightKg: row?.weight_kg == null ? null : Number(row.weight_kg),
            targetWeightKg: typeof target === 'number' ? target : null,
            goalType: typeof goal === 'string' ? goal : null,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [userId]);
  return profile;
}
