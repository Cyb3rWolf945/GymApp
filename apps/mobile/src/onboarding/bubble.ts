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
      return say(r.place[place]);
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
