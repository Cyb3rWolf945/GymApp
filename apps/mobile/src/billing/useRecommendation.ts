import { useEffect, useState } from 'react';
import { type PlanRecommendation, recommendPlan } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { useOnboarding } from '../onboarding/OnboardingProvider';
import { supabase } from '../supabase';

/** The coach's suggestion, from the saved profile (or the quiz still on this device). `null` until the profile is read. */
export function useRecommendation(): PlanRecommendation | null {
  const { user } = useAuth();
  const { answers } = useOnboarding();
  const [saved, setSaved] = useState<Record<string, unknown> | null | undefined>(undefined);
  useEffect(() => {
    if (!user) return;
    let active = true;
    void supabase
      .from('profiles')
      .select('onboarding')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(
        ({ data }) => active && setSaved(((data as { onboarding?: Record<string, unknown> } | null)?.onboarding ?? null)),
        () => active && setSaved(null),
      );
    return () => {
      active = false;
    };
  }, [user]);
  if (saved === undefined) return null;
  return recommendPlan(saved && Object.keys(saved).length > 1 ? saved : (answers as Record<string, unknown>));
}
