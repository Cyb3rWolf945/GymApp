import type { MuscleId } from '../catalog/catalog.ts';

// The 3D body on Progress: a stylised mannequin built from primitives (no downloaded asset, so no licence to carry and nothing
// big to load). Each muscle is one ellipsoid (or a mirrored pair) laid on the surface of the figure, named with the muscle id,
// so a real anatomical model with the same mesh names can replace it later without touching the screen. Units are metres,
// y up, the figure about 1.8 high, the front facing +z.

export interface MuscleMesh {
  muscle: MuscleId;
  /** Centre of the left-hand mesh (the viewer's left, +x); `mirror` adds its image at -x. */
  pos: readonly [number, number, number];
  /** Ellipsoid radii (x, y, z). */
  radii: readonly [number, number, number];
  mirror: boolean;
}

const m = (muscle: MuscleId, pos: [number, number, number], radii: [number, number, number], mirror = true): MuscleMesh => ({ muscle, pos, radii, mirror });

export const MUSCLE_MESHES: readonly MuscleMesh[] = [
  // Front
  m('neck_flexors', [0, 1.54, 0.05], [0.03, 0.05, 0.03], false),
  m('pectoralis_major', [0.09, 1.33, 0.13], [0.09, 0.07, 0.04]),
  m('deltoid_anterior', [0.2, 1.38, 0.07], [0.045, 0.06, 0.05]),
  m('deltoid_lateral', [0.25, 1.38, 0], [0.04, 0.06, 0.05]),
  m('serratus_anterior', [0.15, 1.2, 0.1], [0.03, 0.07, 0.03]),
  m('rectus_abdominis', [0, 1.15, 0.14], [0.06, 0.13, 0.03], false),
  m('obliques', [0.14, 1.1, 0.09], [0.04, 0.1, 0.04]),
  m('hip_flexors', [0.09, 0.96, 0.13], [0.05, 0.04, 0.04]),
  m('hip_adductors', [0.05, 0.78, 0.07], [0.03, 0.1, 0.04]),
  m('quadriceps', [0.1, 0.7, 0.08], [0.06, 0.17, 0.05]),
  m('tibialis_anterior', [0.1, 0.3, 0.05], [0.03, 0.14, 0.03]),
  m('biceps_brachii', [0.27, 1.28, 0.05], [0.035, 0.1, 0.035]),
  m('brachialis', [0.3, 1.25, 0], [0.025, 0.07, 0.03]),
  m('forearm_flexors', [0.31, 1.02, 0.04], [0.03, 0.1, 0.03]),
  // Back
  m('trapezius', [0, 1.38, -0.12], [0.17, 0.1, 0.03], false),
  m('deltoid_posterior', [0.2, 1.38, -0.07], [0.045, 0.06, 0.05]),
  m('rhomboids', [0.05, 1.3, -0.13], [0.05, 0.06, 0.03]),
  m('latissimus_dorsi', [0.13, 1.2, -0.12], [0.07, 0.11, 0.03]),
  m('erector_spinae', [0.04, 1.08, -0.12], [0.025, 0.12, 0.03]),
  m('triceps_brachii', [0.27, 1.28, -0.05], [0.035, 0.1, 0.035]),
  m('forearm_extensors', [0.31, 1.02, -0.04], [0.03, 0.1, 0.03]),
  m('gluteus_maximus', [0.09, 0.93, -0.13], [0.08, 0.07, 0.05]),
  m('gluteus_medius', [0.14, 1.01, -0.1], [0.05, 0.04, 0.04]),
  m('hamstrings', [0.1, 0.7, -0.08], [0.06, 0.17, 0.05]),
  m('gastrocnemius', [0.1, 0.32, -0.05], [0.045, 0.12, 0.04]),
  m('soleus', [0.1, 0.2, -0.04], [0.03, 0.08, 0.03]),
];

/** The bare figure under the muscles: capsules and spheres (centre, size), neutral grey. */
export const MANNEQUIN = {
  head: { pos: [0, 1.68, 0] as const, radius: 0.11 },
  neck: { pos: [0, 1.54, 0] as const, radius: 0.045, length: 0.08 },
  torso: { pos: [0, 1.22, 0] as const, radius: 0.17, length: 0.36, scale: [1.3, 1, 0.8] as const },
  pelvis: { pos: [0, 0.97, 0] as const, radius: 0.17, scale: [1.3, 0.8, 0.9] as const },
  upperArm: { pos: [0.27, 1.27, 0] as const, radius: 0.05, length: 0.26 },
  forearm: { pos: [0.31, 1.0, 0] as const, radius: 0.04, length: 0.25 },
  thigh: { pos: [0.1, 0.7, 0] as const, radius: 0.075, length: 0.38 },
  calf: { pos: [0.1, 0.28, 0] as const, radius: 0.05, length: 0.36 },
} as const;

// The figure follows the person: height scales it up or down, body mass index (BMI) sets how wide it is, and sex shifts the
// shoulders and hips. Every input is clamped to a sane range and a missing value leaves the figure at its default, so
// the result is always a believable body.
export const SHAPE_LIMITS = {
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 250 },
  bmi: { min: 16, max: 40 },
  /** Scale of the figure's height against a 175 cm person. */
  height: { min: 0.88, max: 1.12 },
  /** Width and depth from BMI. */
  build: { min: 0.88, max: 1.3 },
} as const;

export interface BodyShapeInput {
  heightCm?: number | null;
  weightKg?: number | null;
  sex?: string | null;
}

export interface BodyShape {
  /** Vertical scale of the whole figure. */
  height: number;
  /** Width scale of the upper body (shoulders, chest, arms). */
  upper: number;
  /** Width scale of the lower body (hips, legs). */
  lower: number;
  /** Front-to-back scale. */
  depth: number;
  /** The BMI used, or `null` when height or weight is missing. */
  bmi: number | null;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const valid = (v: number | null | undefined, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** The proportions for a person: all factors are 1 for an unknown body, and always inside `SHAPE_LIMITS`. */
export function bodyShape({ heightCm, weightKg, sex }: BodyShapeInput): BodyShape {
  const h = valid(heightCm, SHAPE_LIMITS.heightCm.min, SHAPE_LIMITS.heightCm.max) ? heightCm : null;
  const w = valid(weightKg, SHAPE_LIMITS.weightKg.min, SHAPE_LIMITS.weightKg.max) ? weightKg : null;
  const bmi = h !== null && w !== null ? w / (h / 100) ** 2 : null;
  const height = h === null ? 1 : clamp(h / 175, SHAPE_LIMITS.height.min, SHAPE_LIMITS.height.max);
  const build = bmi === null ? 1 : clamp(1 + (clamp(bmi, SHAPE_LIMITS.bmi.min, SHAPE_LIMITS.bmi.max) - 22) * 0.018, SHAPE_LIMITS.build.min, SHAPE_LIMITS.build.max);
  // Male: broader shoulders and narrower hips; female the other way round; anything else in between.
  const [shoulders, hips] = sex === 'male' ? [1.04, 0.98] : sex === 'female' ? [0.94, 1.08] : [1, 1];
  return { height, upper: build * shoulders, lower: build * hips, depth: clamp(build, 0.9, 1.25), bmi };
}

/** The most developed muscles (a score of at least half of the best), up to `count`: they get the glow pulse on the 3D body. */
export function topDeveloped(scores: ReadonlyMap<string, number>, count = 3): Set<string> {
  return new Set([...scores].filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, count).map(([id]) => id));
}
