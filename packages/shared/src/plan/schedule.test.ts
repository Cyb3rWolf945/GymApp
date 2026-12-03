import { describe, expect, it } from 'vitest';
import { isValidSchedule, moveWorkout, restWeekdays, scheduleFor, trainingSet } from './schedule.ts';

describe('scheduleFor', () => {
  it('uses the preferred weekdays in week order by default', () => {
    expect(scheduleFor(2, ['thu', 'mon'])).toEqual(['mon', 'thu']);
  });
  it('uses the custom order when it trains on the same weekdays', () => {
    expect(scheduleFor(2, ['mon', 'thu'], ['thu', 'mon'])).toEqual(['thu', 'mon']);
  });
  it('ignores a custom schedule that is the wrong length, repeats a day or uses other weekdays than the preferred ones', () => {
    expect(scheduleFor(2, ['mon', 'thu'], ['mon'])).toEqual(['mon', 'thu']);
    expect(scheduleFor(2, ['mon', 'thu'], ['mon', 'mon'])).toEqual(['mon', 'thu']);
    expect(scheduleFor(2, ['mon', 'thu'], ['tue', 'thu'])).toEqual(['mon', 'thu']);
    expect(scheduleFor(2, ['mon', 'thu'], null)).toEqual(['mon', 'thu']);
  });
  it('rejects nonsense', () => {
    expect(isValidSchedule(['mon', 'someday'], 2)).toBe(false);
    expect(isValidSchedule('mon', 1)).toBe(false);
  });
});

describe('moveWorkout', () => {
  it("moves a workout to a rest day: Monday's workout to Tuesday", () => {
    expect(moveWorkout(['mon', 'thu'], 0, 'tue')).toEqual(['tue', 'thu']);
  });
  it('swaps with the workout already on that day', () => {
    expect(moveWorkout(['mon', 'thu'], 0, 'thu')).toEqual(['thu', 'mon']);
  });
  it('does nothing when it is already there or the input is not valid', () => {
    expect(moveWorkout(['mon', 'thu'], 0, 'mon')).toEqual(['mon', 'thu']);
    expect(moveWorkout(['mon', 'thu'], 5, 'tue')).toEqual(['mon', 'thu']);
    expect(moveWorkout(['mon', 'thu'], 0, 'someday' as never)).toEqual(['mon', 'thu']);
  });
  it('never repeats a weekday and does not change its input', () => {
    const s = ['mon', 'wed', 'fri'] as const;
    const out = moveWorkout(s, 1, 'fri');
    expect(new Set(out).size).toBe(3);
    expect(s).toEqual(['mon', 'wed', 'fri']);
  });
});

describe('sets of weekdays', () => {
  it('lists the training and rest weekdays in week order', () => {
    expect(trainingSet(['thu', 'mon'])).toEqual(['mon', 'thu']);
    expect(restWeekdays(['mon', 'thu'])).toEqual(['tue', 'wed', 'fri', 'sat', 'sun']);
  });
});
