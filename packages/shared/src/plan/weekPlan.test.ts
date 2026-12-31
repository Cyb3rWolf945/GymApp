import { describe, expect, it } from 'vitest';
import type { Weekday } from './schedule.ts';
import { effectiveSchedule, emptyWeekPlan, latestMissed, moveTarget, parseWeekPlan, streakDays, weekDates, weekStrip } from './weekPlan.ts';

const WED = new Date(2026, 11, 30, 12); // Wednesday; the week starts on Monday 28 December
const schedule: Weekday[] = ['mon', 'tue', 'wed', 'fri'];
const plan = emptyWeekPlan('2026-12-28');

describe('parseWeekPlan', () => {
  it('keeps this week only, and only real weekdays', () => {
    const raw = { week: '2026-12-28', moved: { tue: 'sat', mon: 'noday' }, skipped: ['mon', 3] };
    expect(parseWeekPlan(raw, '2026-12-28')).toEqual({ week: '2026-12-28', moved: { tue: 'sat' }, skipped: ['mon'] });
    expect(parseWeekPlan(raw, '2027-01-04')).toEqual(emptyWeekPlan('2027-01-04'));
    expect(parseWeekPlan(undefined, '2026-12-28')).toEqual(plan);
  });
});

describe('effectiveSchedule', () => {
  it('moves a workout to a free day and keeps the plan order', () => {
    expect(effectiveSchedule(schedule, { ...plan, moved: { tue: 'sat' } })).toEqual(['mon', 'sat', 'wed', 'fri']);
  });
  it('ignores a move onto a taken day', () => {
    expect(effectiveSchedule(schedule, { ...plan, moved: { tue: 'fri' } })).toEqual(schedule);
  });
});

describe('weekStrip', () => {
  it('marks a past scheduled day with no workout as missed', () => {
    const chips = weekStrip(schedule, plan, ['mon'], WED);
    expect(chips.map((c) => c.state)).toEqual(['done', 'missed', 'planned', 'rest', 'planned', 'rest', 'rest']);
    expect(latestMissed(chips)).toBe('tue');
  });
  it('drops a skipped day and follows a moved one', () => {
    expect(latestMissed(weekStrip(schedule, { ...plan, skipped: ['tue'] }, ['mon'], WED))).toBeNull();
    const moved = weekStrip(schedule, { ...plan, moved: { tue: 'sat' } }, ['mon'], WED);
    expect(moved[1].state).toBe('rest');
    expect(moved[5].state).toBe('planned');
  });
  it('never calls a day before the account existed missed', () => {
    const chips = weekStrip(schedule, plan, [], WED, new Date(2026, 11, 29, 9).toISOString());
    expect(chips[0].state).toBe('rest');
    expect(chips[1].state).toBe('missed');
  });
});

describe('moveTarget', () => {
  it('is the first free day from today on', () => {
    expect(moveTarget(schedule, [], WED)).toBe('thu');
    expect(moveTarget(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], [], WED)).toBeNull();
    expect(moveTarget(schedule, ['thu'], WED)).toBe('sat');
  });
});

describe('streakDays', () => {
  const on = () => schedule;
  const at = (day: number) => new Date(2026, 11, day, 18);
  it('counts back over rest days to the first workout of the run', () => {
    // Fri 25, Mon 28, Tue 29 done: Saturday to Sunday are rest days.
    expect(streakDays([at(25), at(28), at(29)], on, WED)).toBe(6);
  });
  it('a missed scheduled day ends it; today does not until it is over', () => {
    expect(streakDays([at(28)], on, WED)).toBe(0);
    expect(streakDays([at(28)], on, at(29))).toBe(2);
    expect(streakDays([at(30)], on, WED)).toBe(1);
  });
  it('gives the week its own dates', () => {
    expect(weekDates(WED).map((d) => d.getDate())).toEqual([28, 29, 30, 31, 1, 2, 3]);
  });
});
