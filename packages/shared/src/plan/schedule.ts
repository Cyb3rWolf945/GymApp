import { WEEKDAYS } from '../onboarding/schema.ts';

// The user's own workout schedule. `schedule[i]` is the weekday of plan day `i`. By default the plan's days sit on the
// preferred weekdays in week order (`trainingWeekdays`); an edited schedule can put them in any order.

export type Weekday = (typeof WEEKDAYS)[number];

const DEFAULT_SCHEDULE: Record<number, Weekday[]> = {
  1: ['wed'],
  2: ['mon', 'thu'],
  3: ['mon', 'wed', 'fri'],
  4: ['mon', 'tue', 'thu', 'fri'],
  5: ['mon', 'tue', 'wed', 'fri', 'sat'],
  6: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  7: [...WEEKDAYS],
};

const byWeek = (a: Weekday, b: Weekday) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b);

/** The `n` weekdays the user trains on, in week order. Preferred days first; gaps filled from the default spread. */
export function trainingWeekdays(n: number, preferred: readonly Weekday[] = []): Weekday[] {
  const count = Math.min(7, Math.max(0, Math.round(n)));
  const chosen = [...new Set(preferred)].sort(byWeek).slice(0, count);
  for (const d of DEFAULT_SCHEDULE[count] ?? []) {
    if (chosen.length >= count) break;
    if (!chosen.includes(d)) chosen.push(d);
  }
  for (const d of WEEKDAYS) {
    if (chosen.length >= count) break;
    if (!chosen.includes(d)) chosen.push(d);
  }
  return chosen.sort(byWeek);
}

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
