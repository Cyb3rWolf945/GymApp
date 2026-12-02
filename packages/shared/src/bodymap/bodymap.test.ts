import { describe, expect, it } from 'vitest';
import { MUSCLE_IDS } from '../catalog/catalog.ts';
import { type BodyVariant, SHAPE_LIMITS, bodyShape, DEEP_MUSCLE_REGION, MAP_HEIGHT, MAP_WIDTH, bodyDetails, bodyOutline, bodyRegions, regionSets, unmappedMuscles } from './index.ts';

const VARIANTS: BodyVariant[] = ['male', 'female', 'neutral'];

describe('body map', () => {
  it('every muscle in the catalog has a region on the front or the back, or a rule that heats a visible one', () => {
    expect(unmappedMuscles()).toEqual([]);
    const drawn = new Set([...bodyRegions('front'), ...bodyRegions('back')].map((r) => r.muscle));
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
  it('only draws real muscles, once per view, with curves and no straight-line polygons', () => {
    for (const view of ['front', 'back'] as const) {
      const regions = bodyRegions(view);
      const ids = regions.map((r) => r.muscle);
      expect(new Set(ids).size).toBe(ids.length);
      for (const r of regions) {
        expect(MUSCLE_IDS as readonly string[]).toContain(r.muscle);
        expect(r.d).toContain('C');
        expect(r.d).not.toMatch(/ L /);
      }
    }
    for (const d of bodyOutline()) {
      expect(d).toContain('C');
      expect(d).not.toMatch(/ L /);
    }
  });
  it('keeps every shape inside the box, for each body', () => {
    for (const variant of VARIANTS) {
      const all = [...bodyOutline(variant), ...bodyRegions('front', variant).map((r) => r.d), ...bodyRegions('back', variant).map((r) => r.d), ...bodyDetails('front', variant), ...bodyDetails('back', variant)];
      for (const d of all) {
        const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
        for (let i = 0; i < nums.length; i += 2) {
          expect(nums[i], `${variant} x`).toBeGreaterThanOrEqual(-1);
          expect(nums[i], `${variant} x`).toBeLessThanOrEqual(MAP_WIDTH + 1);
          expect(nums[i + 1], `${variant} y`).toBeGreaterThanOrEqual(-1);
          expect(nums[i + 1], `${variant} y`).toBeLessThanOrEqual(MAP_HEIGHT + 1);
        }
      }
    }
  });
  it('the same muscles on all three bodies, with different shapes', () => {
    const ids = (v: BodyVariant) => bodyRegions('front', v).map((r) => r.muscle);
    expect(ids('female')).toEqual(ids('male'));
    expect(ids('neutral')).toEqual(ids('male'));
    expect(bodyOutline('female')).not.toEqual(bodyOutline('male'));
    expect(bodyOutline('neutral')).not.toEqual(bodyOutline('female'));
  });
  it('stays under the path budget per view', () => {
    for (const view of ['front', 'back'] as const) {
      // Regions are drawn twice (the shape and its tap area) next to the outline and the thin lines.
      const paths = bodyOutline().length + bodyRegions(view).length * 2 + bodyDetails(view).length;
      expect(paths).toBeLessThan(120);
    }
  });
  it('draws the regions top to bottom', () => {
    for (const view of ['front', 'back'] as const) {
      const ys = bodyRegions(view).map((r) => r.y);
      expect(ys).toEqual([...ys].sort((a, b) => a - b));
    }
  });
});

describe('feet', () => {
  it('each leg ends in a foot (heel and toe), fully inside the box with room to spare, in every body', () => {
    for (const variant of VARIANTS) {
      const legs = bodyOutline(variant).filter((d) => d.split('M').length === 3); // the shapes drawn as a pair: arms and legs
      const feet = legs.map((d) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)).map((nums) => {
        const ys = nums.filter((_, i) => i % 2 === 1);
        return Math.max(...ys);
      });
      // The lowest point of the legs is below the ankles (y 246) and above the bottom edge.
      const lowest = Math.max(...feet);
      expect(lowest, variant).toBeGreaterThan(256);
      expect(lowest, variant).toBeLessThan(MAP_HEIGHT);
    }
  });
});

import { MANNEQUIN, MUSCLE_MESHES } from './model3d.ts';

describe('3D model meshes', () => {
  it('has one mesh for every muscle the 2D map draws, named with the muscle id, once each', () => {
    const drawn = new Set([...bodyRegions('front'), ...bodyRegions('back')].map((r) => r.muscle));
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
