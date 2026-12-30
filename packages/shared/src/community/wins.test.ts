import { describe, expect, it } from 'vitest';
import { avatarIndex, timeAgo, winsOf, type WinLines } from './wins.ts';

const say: WinLines = {
  record: (n, kg, reps) => `${n} ${kg}x${reps}`,
  recordDetail: (p) => `from ${p}`,
  first: (n) => `first ${n}`,
  firstDetail: (kg, reps) => `${kg}x${reps}`,
  comeback: (w) => `back ${w}`,
  comebackDetail: 'back',
  milestone: (n) => `${n} workouts`,
  milestoneDetail: 'm',
  done: 'done',
  doneDetail: (s) => `${s} sets`,
};
const NOW = new Date(2026, 11, 30, 18);
const set = (day: number, weightKg: number, reps: number, slug = 'bench') => ({ slug, name: slug, weightKg, reps, loggedAt: new Date(2026, 11, day, 10).toISOString() });
const done = (...days: number[]) => days.map((d) => new Date(2026, 11, d, 11).toISOString());

describe('winsOf', () => {
  it('is empty when nothing was trained today', () => {
    expect(winsOf([set(28, 60, 8)], done(28), NOW, say)).toEqual([]);
  });
  it('finds a record, a first, and always the workout itself', () => {
    const wins = winsOf([set(28, 60, 8), set(30, 65, 8), set(30, 20, 10, 'curl')], done(28, 30), NOW, say);
    expect(wins.map((w) => [w.kind, w.title])).toEqual([['record', 'bench 65x8'], ['first', 'first curl'], ['milestone', 'done']]);
    expect(wins[0]!.detail).toBe('from 60');
  });
  it('spots a comeback and a milestone', () => {
    const wins = winsOf([set(30, 40, 8)], done(1, 30), NOW, say);
    expect(wins.map((w) => w.title)).toContain('back 4');
    expect(winsOf([set(30, 40, 8)], done(30), NOW, say).map((w) => w.title)).toContain('1 workouts');
  });
});

describe('feed facts', () => {
  it('says how long ago, and keeps a name on one colour', () => {
    expect(timeAgo(new Date(NOW.getTime() - 30_000).toISOString(), NOW).unit).toBe('now');
    expect(timeAgo(new Date(NOW.getTime() - 3 * 3_600_000).toISOString(), NOW)).toEqual({ unit: 'hours', n: 3 });
    expect(timeAgo(new Date(NOW.getTime() - 50 * 3_600_000).toISOString(), NOW)).toEqual({ unit: 'days', n: 2 });
    expect(avatarIndex('Maya', 4)).toBe(avatarIndex('Maya', 4));
  });
});
