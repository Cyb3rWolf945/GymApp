import { WEEKDAYS } from '../onboarding/schema.ts';
import type { Weekday } from './schedule.ts';
import { weekdayOf } from './today.ts';

export type ChipState = 'done' | 'planned' | 'missed' | 'rest';

export interface WeekChip {
  day: Weekday;
  state: ChipState;
  /** Today's chip: the one with the progress arc. */
  today: boolean;
}

/**
 * The week as seven chips, Monday first: a training day is `done` once a workout was finished that day, `missed` when it is
 * in the past and nothing was done, else `planned`; other days are `rest`. A workout done on a rest day marks that day `done`.
 */
export function weekChips(schedule: readonly Weekday[], doneDays: readonly Weekday[], now: Date): WeekChip[] {
  const todayIndex = WEEKDAYS.indexOf(weekdayOf(now));
  return WEEKDAYS.map((day, i) => {
    const done = doneDays.includes(day);
    const trains = schedule.includes(day);
    const state: ChipState = done ? 'done' : !trains ? 'rest' : i < todayIndex ? 'missed' : 'planned';
    return { day, state, today: i === todayIndex };
  });
}

/** Share of the week's planned workouts that are done (0..1); a week with none planned is 0. */
export function weekProgress(schedule: readonly Weekday[], doneDays: readonly Weekday[]): number {
  if (schedule.length === 0) return 0;
  return Math.min(1, schedule.filter((d) => doneDays.includes(d)).length / schedule.length);
}

/** The weekdays (local time) on which a workout was finished, from the finish timestamps. */
export function weekdaysOf(finishedAt: readonly (string | Date)[]): Weekday[] {
  return [...new Set(finishedAt.map((f) => weekdayOf(new Date(f))))];
}

export type DayTypeFilter = 'all' | 'training' | 'rest';

/** The weekdays that stay on screen for a day-type filter ("all" keeps every one, in order). */
export function filterWeekdaysByDayType<W extends string>(weekdays: readonly W[], dayTypeOf: (weekday: W) => 'training' | 'rest' | undefined, filter: DayTypeFilter): W[] {
  return filter === 'all' ? [...weekdays] : weekdays.filter((w) => dayTypeOf(w) === filter);
}
