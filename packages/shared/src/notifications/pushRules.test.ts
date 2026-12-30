import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUIET_END, DEFAULT_QUIET_START, MAX_PUSHES_PER_DAY, assertNoBodyData, decidePush, hasBodyData, inQuietHours,
  reminderNotification, sanitizePushBody,
} from '../index';

describe('quiet hours', () => {
  it('blocks 22:00 to 07:00 by default, wrapping past midnight', () => {
    expect([DEFAULT_QUIET_START, DEFAULT_QUIET_END]).toEqual([22, 7]);
    for (const h of [22, 23, 0, 3, 6]) expect(inQuietHours(h), String(h)).toBe(true);
    for (const h of [7, 12, 17, 21]) expect(inQuietHours(h), String(h)).toBe(false);
  });
  it('takes a configurable window and a window inside one day', () => {
    expect(inQuietHours(13, 12, 15)).toBe(true);
    expect(inQuietHours(15, 12, 15)).toBe(false);
    expect(inQuietHours(11, 12, 15)).toBe(false);
    expect(inQuietHours(0, 20, 9)).toBe(true);
    expect(inQuietHours(9, 20, 9)).toBe(false);
    expect(inQuietHours(5, 5, 5)).toBe(false); // no window at all
  });
});

describe('decidePush', () => {
  const due = { send: true, message: "Leg day, Ana. 45 min and you're done." } as const;
  it('sends a due reminder during the day, below the daily limit', () => {
    expect(decidePush({ hour: 17, sentToday: 0, decision: due })).toBe(due);
    expect(decidePush({ hour: 12, sentToday: MAX_PUSHES_PER_DAY - 1, decision: due })).toBe(due);
  });
  it('keeps quiet in quiet hours, even when the reminder is due', () => {
    expect(decidePush({ hour: 23, sentToday: 0, decision: due })).toEqual({ send: false, reason: 'quiet_hours' });
    expect(decidePush({ hour: 6, sentToday: 0, decision: due })).toEqual({ send: false, reason: 'quiet_hours' });
    expect(decidePush({ hour: 10, sentToday: 0, quietStart: 9, quietEnd: 17, decision: due })).toEqual({ send: false, reason: 'quiet_hours' });
    expect(decidePush({ hour: 18, sentToday: 0, quietStart: 9, quietEnd: 17, decision: due })).toBe(due);
  });
  it('stops at 3 pushes a day', () => {
    expect(MAX_PUSHES_PER_DAY).toBe(3);
    expect(decidePush({ hour: 17, sentToday: 3, decision: due })).toEqual({ send: false, reason: 'daily_limit' });
  });
  it('keeps the earlier reason when the reminder was not due anyway', () => {
    expect(decidePush({ hour: 23, sentToday: 5, decision: { send: false, reason: 'rest_day' } })).toEqual({ send: false, reason: 'rest_day' });
  });
});

describe('no weight or body data in a push', () => {
  it('flags body measurements and health words, and passes workout facts', () => {
    for (const bad of ['Your weight is 80 kg', 'Body fat down to 12%', 'BMI 24', 'Waist 80 cm', 'I weigh 70', 'Weight loss this week', 'Lost 5 kg', 'Blood pressure check']) {
      expect(hasBodyData(bad), bad).toBe(true);
      expect(() => assertNoBodyData(bad), bad).toThrow(/body data/);
      expect(() => sanitizePushBody(bad), bad).toThrow(/body data/);
    }
    for (const ok of ["Leg day, Ana. 45 min and you're done.", 'Bench 45 kg for 8. Strong!', 'New best: 100 kg squat.']) {
      expect(hasBodyData(ok), ok).toBe(false);
      expect(sanitizePushBody(ok)).toBe(ok);
    }
  });
  it('tidies whitespace before it reaches the lock screen', () => {
    expect(sanitizePushBody('  Leg   day,  Ana.\n45 min  ')).toBe('Leg day, Ana. 45 min');
  });
});

describe('reminderNotification', () => {
  it('builds the inbox row that goes with the push', () => {
    expect(reminderNotification("Leg day, Ana. 45 min and you're done.")).toEqual({
      kind: 'workout',
      title: 'Time to train',
      detail: "Leg day, Ana. 45 min and you're done.",
      action_label: 'Start',
      action_route: '/(app)/workout',
    });
  });
  it('refuses a body that carries body data', () => {
    expect(() => reminderNotification('Your weight is 80 kg')).toThrow(/body data/);
  });
});
