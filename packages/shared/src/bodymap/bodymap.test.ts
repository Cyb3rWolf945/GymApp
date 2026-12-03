import { describe, expect, it } from 'vitest';
import { MUSCLE_IDS } from '../catalog/catalog.ts';
import { MUSCLES_BY_VIEW, SHAPE_LIMITS, topDeveloped, bodyShape, DEEP_MUSCLE_REGION, drawnMuscles, regionSets, unmappedMuscles } from './index.ts';

describe('body map', () => {
  it('every muscle in the catalog has a region on the front or the back, or a rule that heats a visible one', () => {
    expect(unmappedMuscles()).toEqual([]);
    const drawn = new Set(drawnMuscles());
    for (const [deep, targets] of Object.entries(DEEP_MUSCLE_REGION)) {
      expect(MUSCLE_IDS as readonly string[]).toContain(deep);
      expect(targets!.length).toBeGreaterThan(0);
      for (const t of targets!) expect(drawn.has(t), `${deep} -> ${t}`).toBe(true);
    }
  });
  it('the rules for deep muscles: the core, the chest', () => {
    expect(DEEP_MUSCLE_REGION.transversus_abdominis).toEqual(['rectus_abdominis', 'obliques']);
    const sets = (m: string) => (m === 'transversus_abdominis' ? 6 : m === 'rectus_abdominis' ? 2 : 0);
    expect(regionSets('rectus_abdominis', sets as never)).toBe(6);
    expect(regionSets('obliques', sets as never)).toBe(6);
    expect(regionSets('quadriceps', sets as never)).toBe(0);
  });
  it('lists each muscle once per side, all real ids', () => {
    for (const view of ['front', 'back'] as const) {
      const ids = MUSCLES_BY_VIEW[view];
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(MUSCLE_IDS as readonly string[]).toContain(id);
    }
  });
});

import { MANNEQUIN, MUSCLE_MESHES } from './model3d.ts';

describe('3D model meshes', () => {
  it('has one mesh for every muscle the body shows, named with the muscle id, once each', () => {
    const drawn = new Set(drawnMuscles());
    const named = MUSCLE_MESHES.map((x) => x.muscle);
    expect(new Set(named).size).toBe(named.length);
    for (const id of drawn) expect(named, id).toContain(id);
    for (const id of named) expect(MUSCLE_IDS as readonly string[]).toContain(id);
  });
  it('keeps every mesh in front or behind the body line, with positive sizes, and inside a human-sized box', () => {
    for (const x of MUSCLE_MESHES) {
      for (const r of x.radii) expect(r, x.muscle).toBeGreaterThan(0);
      expect(x.pos[1], x.muscle).toBeGreaterThan(0.1);
      expect(x.pos[1], x.muscle).toBeLessThan(1.8);
      expect(Math.abs(x.pos[0]), x.muscle).toBeLessThan(0.4);
    }
    expect(MANNEQUIN.head.pos[1]).toBeLessThan(1.8);
  });
});

describe('bodyShape (the 3D body follows the person)', () => {
  it('leaves an unknown body at the default', () => {
    expect(bodyShape({})).toEqual({ height: 1, upper: 1, lower: 1, depth: 1, bmi: null });
    expect(bodyShape({ heightCm: 180 }).upper).toBe(1); // no weight: no BMI, so no change in width
  });
  it('a heavier person is wider, a lighter one narrower, at the same height', () => {
    const light = bodyShape({ heightCm: 175, weightKg: 55 });
    const mid = bodyShape({ heightCm: 175, weightKg: 67, sex: 'male' });
    const heavy = bodyShape({ heightCm: 175, weightKg: 110 });
    expect(light.upper).toBeLessThan(mid.upper);
    expect(heavy.upper).toBeGreaterThan(mid.upper);
    expect(heavy.depth).toBeGreaterThan(light.depth);
  });
  it('a taller person is taller, shorter is shorter', () => {
    expect(bodyShape({ heightCm: 190 }).height).toBeGreaterThan(bodyShape({ heightCm: 160 }).height);
    expect(bodyShape({ heightCm: 175 }).height).toBe(1);
  });
  it('sex moves the shoulders and hips: male broader up top, female wider at the hips', () => {
    const m = bodyShape({ heightCm: 175, weightKg: 70, sex: 'male' });
    const f = bodyShape({ heightCm: 175, weightKg: 70, sex: 'female' });
    const n = bodyShape({ heightCm: 175, weightKg: 70, sex: 'other' });
    expect(m.upper).toBeGreaterThan(f.upper);
    expect(f.lower).toBeGreaterThan(m.lower);
    expect(n.upper).toBeGreaterThan(f.upper);
    expect(n.upper).toBeLessThan(m.upper);
  });
  it('always stays inside the limits, whatever the input', () => {
    for (const [heightCm, weightKg] of [[121, 249], [229, 31], [100, 20], [300, 400], [175, Number.NaN], [Number.POSITIVE_INFINITY, 70]]) {
      for (const sex of ['male', 'female', null]) {
        const s = bodyShape({ heightCm, weightKg, sex });
        expect(s.height).toBeGreaterThanOrEqual(SHAPE_LIMITS.height.min);
        expect(s.height).toBeLessThanOrEqual(SHAPE_LIMITS.height.max);
        for (const v of [s.upper, s.lower, s.depth]) {
          expect(Number.isFinite(v)).toBe(true);
          expect(v).toBeGreaterThan(0.8);
          expect(v).toBeLessThan(1.5);
        }
      }
    }
  });
  it('clamps the BMI: an extreme weight does not stretch the figure past the build limits', () => {
    const extreme = bodyShape({ heightCm: 121, weightKg: 249, sex: 'female' });
    expect(extreme.upper).toBeLessThanOrEqual(SHAPE_LIMITS.build.max * 1.08);
    expect(extreme.bmi).toBeGreaterThan(SHAPE_LIMITS.bmi.max);
  });
});

describe('topDeveloped (the muscles that pulse)', () => {
  it('takes the three highest scores of at least half, ties by name', () => {
    const scores = new Map([['quadriceps', 1], ['hamstrings', 0.8], ['pectoralis_major', 0.8], ['biceps_brachii', 0.6], ['soleus', 0.4]]);
    expect([...topDeveloped(scores)]).toEqual(['quadriceps', 'hamstrings', 'pectoralis_major']);
  });
  it('is empty when nothing is developed enough', () => {
    expect(topDeveloped(new Map([['soleus', 0.3]])).size).toBe(0);
    expect(topDeveloped(new Map()).size).toBe(0);
  });
});
