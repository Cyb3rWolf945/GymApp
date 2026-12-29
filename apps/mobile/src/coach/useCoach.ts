import { type MascotKind, coachMascot } from '@gymapp/shared';
import { useCoachStyle } from './useCoachStyle';

/** The person's coach: the style their copy is written in and the mascot every screen draws for it. */
export function useCoach(): ReturnType<typeof useCoachStyle> & { kind: MascotKind } {
  const coach = useCoachStyle();
  return { ...coach, kind: coachMascot(coach.style) };
}
