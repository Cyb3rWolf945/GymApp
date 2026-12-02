import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../supabase';

export interface BodyProfile {
  sex: string | null;
  heightCm: number | null;
}

/** The profile fields that shape the 3D body (sex and height). Nothing until they load, so the figure starts at its default. */
export function useBodyProfile(): BodyProfile {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<BodyProfile>({ sex: null, heightCm: null });
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void supabase
      .from('profiles')
      .select('sex,height_cm')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        const row = data as { sex?: string | null; height_cm?: number | string | null } | null;
        if (active) setProfile({ sex: row?.sex ?? null, heightCm: row?.height_cm == null ? null : Number(row.height_cm) });
      });
    return () => {
      active = false;
    };
  }, [userId]);
  return profile;
}
