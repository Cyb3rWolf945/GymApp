import { describe, expect, it } from 'vitest';
import { filterWeekdaysByDayType, weekChips, weekProgress, weekdaysOf } from './week.ts';

const WED = new Date('2026-11-25T10:00:00'); // a Wednesday

describe('weekChips', () => {
  it('marks done, missed, planned and rest days, Monday first', () => {
    const chips = weekChips(['mon', 'wed', 'fri'], ['mon'], WED);
    expect(chips.map((c) => c.day)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    expect(chips.map((c) => c.state)).toEqual(['done', 'rest', 'planned', 'rest', 'planned', 'rest', 'rest']);
    expect(chips.filter((c) => c.today).map((c) => c.day)).toEqual(['wed']);
  });
  it('a past training day with no workout is missed; a workout on a rest day still counts', () => {
    const chips = weekChips(['mon', 'tue'], [], WED);
    expect(chips[0].state).toBe('missed');
    expect(chips[1].state).toBe('missed');
    expect(chips[3].state).toBe('rest');
    expect(weekChips(['mon'], ['sat'], WED)[5].state).toBe('done');
  });
});

describe('weekProgress and weekdaysOf', () => {
  it('counts only planned days and clamps', () => {
    expect(weekProgress(['mon', 'wed', 'fri'], ['mon', 'wed', 'sat'])).toBeCloseTo(2 / 3);
    expect(weekProgress([], ['mon'])).toBe(0);
    expect(weekProgress(['mon'], ['mon'])).toBe(1);
  });
  it('turns finish times into weekdays once each', () => {
    expect(weekdaysOf(['2026-11-23T09:00:00', '2026-11-23T18:00:00', new Date('2026-11-25T08:00:00')])).toEqual(['mon', 'wed']);
  });
});

describe('filterWeekdaysByDayType', () => {
  const type = (d: string) => (['mon', 'thu'].includes(d) ? ('training' as const) : ('rest' as const));
  const week = ['mon', 'tue', 'wed', 'thu', 'fri'];
  it('keeps everything for all, and one kind otherwise', () => {
    expect(filterWeekdaysByDayType(week, type, 'all')).toEqual(week);
    expect(filterWeekdaysByDayType(week, type, 'training')).toEqual(['mon', 'thu']);
    expect(filterWeekdaysByDayType(week, type, 'rest')).toEqual(['tue', 'wed', 'fri']);
  });
});
