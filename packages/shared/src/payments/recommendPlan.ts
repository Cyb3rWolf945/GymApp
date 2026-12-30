import type { PaidTier } from './pricing.ts';

// #352: which plan the coach suggests, from the quiz answers, and why. A suggestion only: it never changes prices or access.

export type RecommendGoal = 'cut' | 'bulk' | 'recomp';

export interface PlanReasons {
  goal: RecommendGoal | null;
  daysPerWeek: number | null;
  wantsMeals: boolean;
  wantsChat: boolean;
}

export interface PlanRecommendation {
  tier: PaidTier;
  reasons: PlanReasons;
}

const isGoal = (v: unknown): v is RecommendGoal => v === 'cut' || v === 'bulk' || v === 'recomp';

/**
 * Chat asks for Elite, meals for Pro, workouts alone for Basic. Someone who answered the food questions (diet or meals a day)
 * wants meals. With no answers at all the suggestion is Pro, the plan selected before there was one.
 */
export function recommendPlan(onboarding: Record<string, unknown> | null | undefined): PlanRecommendation {
  const a = onboarding ?? {};
  const days = typeof a.daysPerWeek === 'number' && a.daysPerWeek > 0 ? Math.round(a.daysPerWeek) : null;
  const reasons: PlanReasons = {
    goal: isGoal(a.goalType) ? a.goalType : null,
    daysPerWeek: days,
    wantsMeals: typeof a.diet === 'string' || typeof a.mealsPerDay === 'number',
    wantsChat: a.wantsChat === true,
  };
  const answered = reasons.goal !== null || days !== null || reasons.wantsMeals || reasons.wantsChat;
  const tier: PaidTier = reasons.wantsChat ? 'elite' : reasons.wantsMeals || !answered ? 'pro' : 'basic';
  return { tier, reasons };
}
