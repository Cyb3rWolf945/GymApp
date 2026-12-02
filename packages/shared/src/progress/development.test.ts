import { describe, expect, it } from 'vitest';
import { type MuscleSet, type SetRecord } from './index.ts';
import { DEVELOPMENT_WEEKS, TREND_BONUS_MAX, developmentScores } from './development.ts';

const now = new Date('2026-12-02T12:00:00Z');
const day = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const set = (slug: string, d: number, muscles: [string, 'primary' | 'secondary'][]): MuscleSet => ({ slug, name: slug, loggedAt: day(d), muscles: muscles.map(([muscle, role]) => ({ muscle, role })) });
const rec = (slug: string, d: number, kg: number): SetRecord => ({ slug, name: slug, weightKg: kg, reps: 5, loggedAt: day(d) });

describe('developmentScores', () => {
  it('weights primary 1.0 and secondary 0.5 and normalises against the best muscle', () => {
    const sets = [set('bench', 3, [['pectoralis_major', 'primary'], ['triceps_brachii', 'secondary']]), set('bench', 4, [['pectoralis_major', 'primary'], ['triceps_brachii', 'secondary']])];
    const d = developmentScores(sets, [], now);
    expect(d.scores.get('pectoralis_major')).toBe(1);
    expect(d.scores.get('triceps_brachii')).toBe(0.5);
    expect(d.scores.get('quadriceps')).toBe(0);
    expect(d.empty).toBe(false);
  });
  it('a rising e1RM lifts the muscles of that lift, by at most the cap', () => {
    const sets = [set('bench', 3, [['pectoralis_major', 'primary']]), set('squat', 3, [['quadriceps', 'primary']])];
    const rising = [rec('bench', 60, 60), rec('bench', 3, 100)]; // +67%: capped
    const flat = [rec('squat', 60, 100), rec('squat', 3, 100)];
    const d = developmentScores(sets, [...rising, ...flat], now);
    expect(d.scores.get('pectoralis_major')).toBe(1);
    expect(d.scores.get('quadriceps')).toBe(Math.round((1 / (1 + TREND_BONUS_MAX)) * 100) / 100);
    // A falling lift gets no bonus (and no penalty).
    const falling = developmentScores([set('squat', 3, [['quadriceps', 'primary']])], [rec('squat', 60, 120), rec('squat', 3, 100)], now);
    expect(falling.scores.get('quadriceps')).toBe(1);
  });
  it('only the last weeks count, and future sets are ignored', () => {
    const old = set('squat', DEVELOPMENT_WEEKS * 7 + 5, [['quadriceps', 'primary']]);
    const future = set('squat', -3, [['quadriceps', 'primary']]);
    const d = developmentScores([old, future], [], now);
    expect(d.empty).toBe(true);
  });
  it('no history is an empty state: no scores above 0, no top, no room to grow', () => {
    const d = developmentScores([], [], now);
    expect(d.empty).toBe(true);
    expect(d.top).toEqual([]);
    expect(d.roomToGrow).toEqual([]);
    expect([...d.scores.values()].every((v) => v === 0)).toBe(true);
  });
  it('unknown muscle ids are ignored', () => {
    const d = developmentScores([set('x', 2, [['not_a_muscle', 'primary'], ['quadriceps', 'primary']])], [], now);
    expect(d.scores.get('quadriceps')).toBe(1);
    expect(d.scores.has('not_a_muscle' as never)).toBe(false);
  });
  it('top three are the highest trained muscles, best first; ties break by name; room to grow are the lowest drawn ones', () => {
    const sets = [
      ...Array.from({ length: 4 }, (_, i) => set('a', i + 1, [['quadriceps', 'primary']])),
      ...Array.from({ length: 3 }, (_, i) => set('b', i + 1, [['pectoralis_major', 'primary']])),
      ...Array.from({ length: 3 }, (_, i) => set('c', i + 1, [['biceps_brachii', 'primary']])),
      set('d', 2, [['hamstrings', 'primary']]),
    ];
    const d = developmentScores(sets, [], now);
    expect(d.top).toEqual(['quadriceps', 'biceps_brachii', 'pectoralis_major']); // pec and biceps tie at 0.75: by name
    expect(d.roomToGrow).toHaveLength(3);
    for (const m of d.roomToGrow) expect(d.scores.get(m)).toBe(0);
  });
  it('a deep muscle shows through the visible one it heats', () => {
    const d = developmentScores([set('plank', 2, [['transversus_abdominis', 'primary']])], [], now);
    expect(d.scores.get('rectus_abdominis')).toBe(1);
    expect(d.scores.get('obliques')).toBe(1);
  });
});
