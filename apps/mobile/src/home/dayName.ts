import { workoutFocus } from '@gymapp/shared';
import { en } from '../copy/en';

/** The short name of a workout day ("Push", "Legs"), for the week strip and the missed card; an unusual name stays itself. */
export function shortDayName(dayName: string): string {
  const focus = workoutFocus(dayName);
  return focus === 'other' ? dayName.split(' ')[0] : en.home.focus[focus];
}
