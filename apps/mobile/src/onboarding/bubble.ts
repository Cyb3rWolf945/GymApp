import type { PartialAnswers, StepId } from '@gymapp/shared';
import { en } from '../copy/en';
import type { MascotMood } from '../ui/mascotLogic';
import { placeOf } from './place';

const r = en.onboarding.reactions;

/** What the coach says about the answer given on a step (null before there is one), and the face that goes with it. */
export function reactionFor(step: StepId, a: PartialAnswers): { line: string | null; mood: MascotMood } {
  const say = (line: string | null | undefined, mood: MascotMood = 'cheer') => ({ line: line ?? null, mood: line ? mood : ('happy' as MascotMood) });
  switch (step) {
    case 'goal':
      return say(a.goalType ? r.goal[a.goalType] : null);
    case 'basics':
      return say(a.sex ? r.basics : null, 'happy');
    case 'target':
      return say(a.targetWeightKg ? r.target : null, 'happy');
    case 'experience':
      return say(a.experience ? r.experience[a.experience] : null);
    case 'availability':
      return say(a.daysPerWeek ? r.days(a.daysPerWeek) : null, 'happy');
    case 'equipment': {
      const place = placeOf(a.location, a.equipment);
      if (!place) return { line: null, mood: 'think' };
      if (place === 'home') {
        const have = (a.equipment ?? []).map((e) => en.onboarding.steps.equipment.equipment[e].toLowerCase());
        const two = have.length > 1 ? r.and(have[0], have[1]) : have[0];
        return have.length ? say(r.home(have.length > 2 ? r.more(two) : two), 'happy') : { line: r.homeEmpty, mood: 'think' };
      }
      return say(r.place[place], place === 'full' ? 'cheer' : 'happy');
    }
    case 'injuries':
      return (a.contraindications?.length ?? 0) > 0 || a.injuryNote ? say(r.injuries, 'think') : { line: null, mood: 'happy' };
    case 'activity':
      return say(a.activity ? r.activity : null, 'happy');
    case 'diet':
      return say(a.diet ? r.diet : null);
    case 'allergies':
      return say((a.allergens?.length ?? 0) > 0 ? r.allergies : null, 'think');
    case 'budget':
      return say(a.budget || a.cookingMinutes ? r.budget : null, 'happy');
    case 'consents': {
      const c = a.consents;
      return say(c?.terms && c.privacy && c.healthData && c.disclaimer ? r.consents : null);
    }
    default:
      return { line: null, mood: 'happy' };
  }
}

/** The second bubble line that goes with a reaction (the mockups use the reaction as the title on goal, days and place). */
export function reactionSub(step: StepId, a: PartialAnswers): string | undefined {
  switch (step) {
    case 'goal':
      return a.goalType ? r.goalSub : undefined;
    case 'availability':
      return a.daysPerWeek ? r.daysSub(a.daysPerWeek) : undefined;
    case 'equipment': {
      const place = placeOf(a.location, a.equipment);
      if (!place) return undefined;
      if (place === 'home') return a.equipment?.length ? r.homeSub : r.homeEmpty;
      return r.placeSub[place];
    }
    default:
      return undefined;
  }
}

/** The title, sub and mood the coach bubble shows for this step: the next question, or the coach reacting to the answer. */
export function bubbleCopy(step: StepId, a: PartialAnswers, fallback: { title: string; body?: string }): { title: string; sub?: string; mood: MascotMood } {
  const reaction = reactionFor(step, a);
  const base = { title: fallback.title, sub: fallback.body, mood: reaction.mood };
  if (step === 'goal' && a.goalType) return { ...base, title: reaction.line ?? fallback.title, sub: reactionSub(step, a) };
  if (step === 'availability' && a.daysPerWeek) return { ...base, title: reaction.line ?? fallback.title, sub: reactionSub(step, a) };
  if (step === 'equipment') {
    const place = placeOf(a.location, a.equipment);
    if (place === 'home' && !a.equipment?.length) return { ...base, title: r.homeQuestion, sub: r.homeEmpty, mood: 'think' };
    if (place) return { ...base, title: reaction.line ?? fallback.title, sub: reactionSub(step, a) };
  }
  return { ...base, sub: reaction.line ?? fallback.body };
}
