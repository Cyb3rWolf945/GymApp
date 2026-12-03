import { WEEKDAYS } from '../onboarding/schema.ts';
import { trainingWeekdays, type Weekday } from './today.ts';

// The user's own workout schedule. `schedule[i]` is the weekday of plan day `i`. By default the plan's days sit on the
// preferred weekdays in week order (`trainingWeekdays`); an edited schedule can put them in any order.

const isWeekday = (v: unknown): v is Weekday => typeof v === 'string' && (WEEKDAYS as readonly string[]).includes(v);

/** A usable custom schedule: one weekday per plan day, none twice. */
export function isValidSchedule(custom: unknown, dayCount: number): custom is Weekday[] {
  return Array.isArray(custom) && custom.length === dayCount && custom.every(isWeekday) && new Set(custom).size === custom.length;
}

/**
 * The weekday of each plan day. The custom schedule counts only while it uses exactly the weekdays the user trains on
 * (so changing the preferred days in the profile, or a plan with another number of days, falls back to the default).
 */
export function scheduleFor(dayCount: number, preferred: readonly Weekday[] = [], custom?: readonly Weekday[] | null): Weekday[] {
  const base = trainingWeekdays(dayCount, preferred);
  if (custom && isValidSchedule(custom, dayCount) && custom.every((d) => base.includes(d))) return [...custom];
  return base;
}

/** Move the workout of plan day `dayIndex` to `to`. An occupied weekday swaps places with the workout that was there. */
export function moveWorkout(schedule: readonly Weekday[], dayIndex: number, to: Weekday): Weekday[] {
  if (dayIndex < 0 || dayIndex >= schedule.length || !isWeekday(to)) return [...schedule];
  const next = [...schedule];
  const other = next.indexOf(to);
  if (other === dayIndex) return next;
  if (other >= 0) next[other] = next[dayIndex];
  next[dayIndex] = to;
  return next;
}

/** The weekdays the user trains on, in week order. */
export const trainingSet = (schedule: readonly Weekday[]): Weekday[] => [...schedule].sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b));

/** The weekdays with no workout, in week order. */
export const restWeekdays = (schedule: readonly Weekday[]): Weekday[] => WEEKDAYS.filter((d) => !schedule.includes(d));
