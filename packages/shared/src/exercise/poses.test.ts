import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPECS, movementOf, phaseOf, poseAt, propOf, stepFigures, type Joint, type Movement } from './poses.ts';

const seedSlugs = [...readFileSync(new URL('../../../../supabase/seed/01_exercises.sql', import.meta.url), 'utf8').matchAll(/^\('([a-z0-9-]+)',/gm)].map((m) => m[1]!);

describe('poses', () => {
  it('maps common exercises to a movement and leaves the rest without one', () => {
    expect(movementOf('barbell-bench-press')).toBe('bench');
    expect(movementOf('push-up')).toBe('pushup');
    expect(movementOf('barbell-back-squat')).toBe('squat');
    expect(movementOf('barbell-curl')).toBe('curl');
    expect(movementOf('lat-pulldown')).toBe('pulldown');
    expect(movementOf('seated-cable-row')).toBe('row');
    expect(movementOf('standing-barbell-overhead-press')).toBe('overhead');
    expect(movementOf('plank')).toBeNull();
  });
  it('covers at least 30 exercises of the catalog', () => {
    expect(seedSlugs.length).toBeGreaterThan(100);
    expect(seedSlugs.filter((s) => movementOf(s)).length).toBeGreaterThanOrEqual(30);
  });
  it('every joint of every pose stays inside the 100 x 100 box', () => {
    for (const m of Object.keys(SPECS) as Movement[])
      for (const t of [0, 0.5, 1])
        for (const j of Object.keys(poseAt(m, t)) as Joint[]) {
          const [x, y] = poseAt(m, t)[j];
          expect(x, `${m} ${j}`).toBeGreaterThanOrEqual(0);
          expect(x, `${m} ${j}`).toBeLessThanOrEqual(100);
          expect(y, `${m} ${j}`).toBeGreaterThanOrEqual(0);
          expect(y, `${m} ${j}`).toBeLessThanOrEqual(100);
        }
  });
  it('the start and the end of each movement differ', () => {
    for (const m of Object.keys(SPECS) as Movement[]) expect(JSON.stringify(poseAt(m, 0)), m).not.toBe(JSON.stringify(poseAt(m, 1)));
  });
  it('puts the first step at the start, the last at the end and clamps odd inputs', () => {
    expect(phaseOf(0, 4)).toBe(0);
    expect(phaseOf(3, 4)).toBe(1);
    expect(phaseOf(0, 1)).toBe(0);
    expect(poseAt('curl', -1)).toEqual(poseAt('curl', 0));
    expect(poseAt('curl', 9)).toEqual(poseAt('curl', 1));
  });
  it('gives one figure per step, or none for an exercise without one', () => {
    expect(stepFigures('push-up', 3)).toHaveLength(3);
    expect(stepFigures('barbell-bench-press', 2)![0]!.bench).toBe(true);
    expect(stepFigures('plank', 3)).toBeNull();
    expect(stepFigures('push-up', 0)).toBeNull();
  });
  it('knows what the figure holds', () => {
    expect(propOf('barbell-curl', 'curl')).toBe('barbell');
    expect(propOf('dumbbell-curl', 'curl')).toBe('dumbbell');
    expect(propOf('push-up', 'pushup')).toBe('none');
  });
});
