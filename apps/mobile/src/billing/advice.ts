import type { PaidTier, PlanReasons, PlanRecommendation } from '@gymapp/shared';
import { en } from '../copy/en';
import type { MascotMood } from '../ui/mascotLogic';

const t = en.paywall.advice;

/** What the coach says about the picked plan: why it fits (cheer), what Basic leaves out (think) or what a bigger one adds. */
export function advice({ tier, reasons }: PlanRecommendation, selected: PaidTier): { mood: MascotMood; line: string } {
  if (selected === tier) {
    const why = [
      reasons.goal ? t.why.goal[reasons.goal] : null,
      reasons.daysPerWeek ? t.why.days(reasons.daysPerWeek) : null,
      reasons.wantsChat ? t.why.chat : reasons.wantsMeals ? t.why.meals : null,
    ].filter((x): x is string => x !== null);
    const sentence = why.length > 1 ? t.and(why.slice(0, -1).join(', '), why[why.length - 1]) : (why[0] ?? '');
    return { mood: 'cheer', line: t.fits(en.paywall.plans[tier].name, sentence) };
  }
  if (selected === 'basic') return { mood: 'think', line: reasons.wantsMeals ? t.basicNoMeals : t.basic };
  return { mood: 'happy', line: selected === 'elite' ? t.elite : t.pro };
}

/** The "Based on" chips. */
export function basedOn(r: PlanReasons): string[] {
  return [
    r.goal ? t.chips.goal[r.goal] : null,
    r.daysPerWeek ? t.chips.days(r.daysPerWeek) : null,
    r.wantsMeals ? t.chips.meals : null,
    r.wantsChat ? t.chips.chat : null,
  ].filter((x): x is string => x !== null);
}
