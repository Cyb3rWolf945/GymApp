import type { MuscleSet } from '../progress/muscles.ts';
import type { BodyShape } from './model3d.ts';
import { bodyShape, type BodyShapeInput } from './model3d.ts';

// The goal drawn over the 3D body, and this week's muscles by group (docs/DESIGN.md §4).

export interface GoalInput extends BodyShapeInput {
  targetWeightKg?: number | null;
  goalType?: string | null;
}

/** The shape the person is heading for: their target weight, with a little more muscle when building, a tighter lower body when cutting. */
export function goalShape({ heightCm, weightKg, sex, targetWeightKg, goalType }: GoalInput): BodyShape {
  const s = bodyShape({ heightCm, sex, weightKg: targetWeightKg ?? weightKg });
  const [upper, lower] = goalType === 'bulk' || goalType === 'recomp' ? [1.07, 1.03] : goalType === 'cut' ? [0.98, 0.94] : [1.03, 1];
  return { ...s, upper: s.upper * upper, lower: s.lower * lower };
}

type Point = readonly [number, number];

/** Half of the trunk and leg silhouette, from the neck down the outside and back up the inside, in mannequin units. */
const BODY_HALF: readonly Point[] = [[0.06, 1.56], [0.24, 1.48], [0.24, 1.32], [0.2, 1.14], [0.24, 0.98], [0.2, 0.74], [0.17, 0.52], [0.175, 0.34], [0.15, 0.06], [0.05, 0.05], [0.04, 0.34], [0.03, 0.5], [0.015, 0.84], [0, 0.86]];
const ARM: readonly Point[] = [[0.25, 1.46], [0.34, 1.29], [0.375, 1.02], [0.375, 0.84], [0.3, 0.84], [0.27, 1.0], [0.245, 1.2]];
const HEAD = { y: 1.68, r: 0.125 };

/** Closed lines (x, y pairs) around a body of this shape: head, trunk with legs, and both arms. */
export function goalOutline(shape: BodyShape): Point[][] {
  const fit = ([x, y]: Point): Point => [x * (y >= 1 ? shape.upper : shape.lower), y * shape.height];
  const mirror = (line: readonly Point[]): Point[] => line.map(([x, y]) => [-x, y]);
  const head: Point[] = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return [Math.cos(a) * HEAD.r * shape.upper, (HEAD.y + Math.sin(a) * HEAD.r) * shape.height];
  });
  const body = [...BODY_HALF, ...mirror(BODY_HALF).reverse()].map(fit);
  return [head, body, ARM.map(fit), mirror(ARM).map(fit)];
}

export interface Dash {
  /** Centre, length and direction (radians) of one dash. */
  x: number;
  y: number;
  length: number;
  angle: number;
}

/** A closed line cut into dashes, so it can be drawn thick (a WebGL line is always one pixel). */
export function dashes(line: readonly Point[], dash = 0.045, gap = 0.03): Dash[] {
  const out: Dash[] = [];
  let phase = 0; // how far into the current dash + gap we are
  for (let i = 0; i < line.length; i++) {
    const [x1, y1] = line[i]!;
    const [x2, y2] = line[(i + 1) % line.length]!;
    const total = Math.hypot(x2 - x1, y2 - y1);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    let at = 0;
    while (at < total - 1e-9) {
      const inDash = phase < dash;
      const step = Math.min(total - at, inDash ? dash - phase : dash + gap - phase);
      if (inDash && step > 0.004) {
        const mid = at + step / 2;
        out.push({ x: x1 + Math.cos(angle) * mid, y: y1 + Math.sin(angle) * mid, length: step, angle });
      }
      at += step;
      phase = (phase + step) % (dash + gap);
    }
  }
  return out;
}

export const HEAT_FILTERS = ['off', 'push', 'legs', 'both'] as const;
export type HeatFilter = (typeof HEAT_FILTERS)[number];

const PUSH = ['pectoralis_major', 'pectoralis_minor', 'serratus_anterior', 'deltoid_anterior', 'deltoid_lateral', 'triceps_brachii'];
const LEGS = ['quadriceps', 'hamstrings', 'gluteus_maximus', 'gluteus_medius', 'hip_adductors', 'hip_flexors', 'gastrocnemius', 'soleus', 'tibialis_anterior'];

/** Sets in the week from which a muscle counts as "worked a lot" (a helper's set counts half). */
export const WORKED_A_LOT = 6;
/** Where the two levels sit on the heat ramp: 1 is "worked a lot", 0.5 "some". */
export const HEAT_LOT = 1;
export const HEAT_SOME = 0.5;

/** This week's muscles of the group, each 1 (a lot) or 0.5 (some). `since` is the start of the week. */
export function weekHeat(sets: readonly MuscleSet[], filter: Exclude<HeatFilter, 'off'>, since: Date): Map<string, number> {
  const group = filter === 'push' ? PUSH : filter === 'legs' ? LEGS : [...PUSH, ...LEGS];
  const count = new Map<string, number>();
  for (const s of sets) {
    if (Date.parse(s.loggedAt) < since.getTime()) continue;
    for (const m of s.muscles) if (group.includes(m.muscle)) count.set(m.muscle, (count.get(m.muscle) ?? 0) + (m.role === 'primary' ? 1 : 0.5));
  }
  return new Map([...count].map(([m, n]) => [m, n >= WORKED_A_LOT ? HEAT_LOT : HEAT_SOME]));
}
