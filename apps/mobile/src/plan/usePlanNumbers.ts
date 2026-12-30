import { useEffect, useState } from 'react';
import { type PartialAnswers, buildPlanInputs, isComplete, toProfileUpdate } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { fetchSavedProfile } from './api';

export interface PlanNumbers {
  kcal: number;
  proteinG: number;
  workouts: number;
  meals: number | null;
}

function numbersFrom(row: unknown): PlanNumbers | null {
  try {
    const p = buildPlanInputs(row as never);
    return { kcal: p.targets.rest.kcal, proteinG: p.targets.rest.proteinG, workouts: p.daysPerWeek, meals: p.mealsPerDay ? p.mealsPerDay * 7 : null };
  } catch {
    return null;
  }
}

/** The numbers on the result chips: from the quiz still on this device, else from the saved profile. */
export function usePlanNumbers(answers: PartialAnswers): PlanNumbers | null {
  const { user } = useAuth();
  const [numbers, setNumbers] = useState<PlanNumbers | null>(null);
  useEffect(() => {
    // Once the numbers are known they stay (the answers are cleared when the profile is saved).
    if (numbers) return;
    if (isComplete(answers)) return setNumbers(numbersFrom(toProfileUpdate(answers)));
    if (!user) return;
    let active = true;
    void fetchSavedProfile(user.id).then((row) => active && setNumbers(numbersFrom(row)), () => {});
    return () => {
      active = false;
    };
  }, [answers, user, numbers]);
  return numbers;
}
