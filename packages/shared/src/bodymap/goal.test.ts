import { describe, expect, it } from 'vitest';
import { dashes, goalOutline, goalShape, weekHeat } from './goal.ts';
import { bodyShape } from './model3d.ts';

const person = { heightCm: 180, weightKg: 90, sex: 'male' };

describe('goalShape', () => {
  it('uses the target weight, and builds or tightens with the goal', () => {
    const now = bodyShape(person);
    const cut = goalShape({ ...person, targetWeightKg: 78, goalType: 'cut' });
    expect(cut.upper).toBeLessThan(now.upper);
    expect(goalShape({ ...person, goalType: 'bulk' }).upper).toBeGreaterThan(now.upper);
  });
});

describe('goalOutline', () => {
  it('draws head, body and two arms that follow the shape', () => {
    const [head, body, right, left] = goalOutline(bodyShape(person));
    expect(head!.length).toBe(20);
    expect(Math.max(...body!.map(([x]) => x))).toBeCloseTo(-Math.min(...body!.map(([x]) => x)));
    expect(right![0]![0]).toBeCloseTo(-left![0]![0]);
    const wide = goalOutline({ ...bodyShape(person), upper: 2 });
    expect(wide[1]![1]![0]).toBeGreaterThan(body![1]![0]);
  });
});

describe('dashes', () => {
  it('cuts a closed line into dashes of about the given length, keeping the gaps', () => {
    const square = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
    const out = dashes(square, 0.1, 0.1);
    expect(out.every((d) => d.length <= 0.1 + 1e-9)).toBe(true);
    expect(out.reduce((n, d) => n + d.length, 0)).toBeCloseTo(2, 1);
  });
});

describe('weekHeat', () => {
  const since = new Date('2026-11-23T00:00:00Z');
  const set = (muscle: string, at = '2026-11-24T10:00:00Z', role: 'primary' | 'secondary' = 'primary') => ({ slug: 'x', name: 'x', loggedAt: at, muscles: [{ muscle, role }] });
  it('keeps this week and the chosen group, in two levels', () => {
    const sets = [...Array.from({ length: 6 }, () => set('pectoralis_major')), set('triceps_brachii', undefined, 'secondary'), set('quadriceps'), set('deltoid_anterior', '2026-11-20T10:00:00Z')];
    expect([...weekHeat(sets, 'push', since)]).toEqual([['pectoralis_major', 1], ['triceps_brachii', 0.5]]);
    expect([...weekHeat(sets, 'legs', since)]).toEqual([['quadriceps', 0.5]]);
    expect(weekHeat(sets, 'both', since).size).toBe(3);
  });
});
