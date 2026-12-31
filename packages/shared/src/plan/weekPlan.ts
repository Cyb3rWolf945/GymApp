import { WEEKDAYS } from '../onboarding/schema.ts';
import type { Weekday } from './schedule.ts';
import { dateKey, weekdayOf } from './today.ts';
import { type WeekChip, weekChips } from './week.ts';

// This week's own changes to the schedule (a missed workout moved or skipped) and the streak. The weekly schedule itself is
// untouched: the changes carry the week they belong to and are ignored in any other week.

export interface WeekPlan {
  /** `week_start` (Monday, yyyy-mm-dd) of the week the changes belong to. */
  week: string;
  /** Scheduled weekday → the weekday it was moved to. */
  moved: Partial<Record<Weekday, Weekday>>;
  /** Missed weekdays the person chose to skip. */
  skipped: Weekday[];
}

const isDay = (v: unknown): v is Weekday => typeof v === 'string' && (WEEKDAYS as readonly string[]).includes(v);

export const emptyWeekPlan = (week: string): WeekPlan => ({ week, moved: {}, skipped: [] });

/** What was saved, if it is for this week; anything else is dropped. */
export function parseWeekPlan(raw: unknown, week: string): WeekPlan {
  const v = (raw ?? {}) as { week?: unknown; moved?: unknown; skipped?: unknown };
  if (v.week !== week) return emptyWeekPlan(week);
  const moved = Object.fromEntries(Object.entries((v.moved ?? {}) as Record<string, unknown>).filter(([from, to]) => isDay(from) && isDay(to))) as WeekPlan['moved'];
  return { week, moved, skipped: Array.isArray(v.skipped) ? v.skipped.filter(isDay) : [] };
}

/** This week's schedule, index-aligned with the plan days. A move onto a day that is already taken is ignored. */
export function effectiveSchedule(schedule: readonly Weekday[], plan: WeekPlan): Weekday[] {
  const out = [...schedule];
  for (const [from, to] of Object.entries(plan.moved) as [Weekday, Weekday][]) {
    const i = out.indexOf(from);
    if (i >= 0 && !out.includes(to)) out[i] = to;
  }
  return out;
}

const dayAt = (now: Date, offset: number): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);

/** The date of each weekday of the current week, Monday first. */
export function weekDates(now: Date): Date[] {
  const monday = -WEEKDAYS.indexOf(weekdayOf(now));
  return WEEKDAYS.map((_, i) => dayAt(now, monday + i));
}

/**
 * The week strip after the week's changes. Skipped workouts leave the plan; a day before the account existed is never "missed".
 */
export function weekStrip(schedule: readonly Weekday[], plan: WeekPlan, doneDays: readonly Weekday[], now: Date, since?: string | null): WeekChip[] {
  const active = effectiveSchedule(schedule, plan).filter((d) => !plan.skipped.includes(d));
  const dates = weekDates(now);
  const from = since ? dateKey(new Date(since)) : null;
  return weekChips(active, doneDays, now).map((c, i) => (c.state === 'missed' && from && dateKey(dates[i]) < from ? { ...c, state: 'rest' } : c));
}

/** The most recent missed day of this week, if any. */
export const latestMissed = (chips: readonly WeekChip[]): Weekday | null => [...chips].reverse().find((c) => c.state === 'missed')?.day ?? null;

/** Where a missed workout can go: the first day from today on with no workout planned or done. */
export function moveTarget(schedule: readonly Weekday[], doneDays: readonly Weekday[], now: Date): Weekday | null {
  const today = WEEKDAYS.indexOf(weekdayOf(now));
  return WEEKDAYS.slice(today).find((d) => !schedule.includes(d) && !doneDays.includes(d)) ?? null;
}

/**
 * The streak in days, up to `now`: it runs back until a scheduled day with no workout, and counts from the first workout of
 * that run. Rest days keep it going; today does not break it before it is over.
 */
export function streakDays(finishedAt: readonly (string | Date)[], scheduleOn: (date: Date) => readonly Weekday[], now: Date, maxDays = 366): number {
  const done = new Set(finishedAt.map((f) => dateKey(new Date(f))));
  let length = 0;
  for (let i = 0; i < maxDays; i++) {
    const d = dayAt(now, -i);
    if (done.has(dateKey(d))) length = i + 1;
    else if (i > 0 && scheduleOn(d).includes(weekdayOf(d))) break;
  }
  return length;
}
