// Original stick-figure poses for the "How to do it" card. No outside artwork: every figure is drawn from these
// coordinates (a side view in a 100 x 100 box, y pointing down, floor at y = 92), so there is no licence to track.

export type Joint = 'head' | 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle';
export type Pose = Record<Joint, readonly [number, number]>;
export type Movement = 'squat' | 'lunge' | 'hinge' | 'bench' | 'pushup' | 'overhead' | 'row' | 'pulldown' | 'curl' | 'extension' | 'raise';
export type Prop = 'barbell' | 'dumbbell' | 'none';

export const FLOOR_Y = 92;

interface Spec {
  start: Pose;
  end: Pose;
  /** A bench under the body (lying movements). */
  bench?: boolean;
}

const stand = { head: [50, 10], shoulder: [50, 22], hip: [50, 52], knee: [51, 72], ankle: [50, 92] } as const;
const hinged = { head: [80, 44], shoulder: [70, 48], hip: [40, 52], knee: [46, 72], ankle: [50, 92] } as const;
const seated = { head: [50, 36], shoulder: [50, 48], hip: [50, 80], knee: [70, 72], ankle: [72, 92] } as const;
const lying = { head: [14, 60], shoulder: [26, 64], hip: [55, 66], knee: [76, 52], ankle: [82, 88] } as const;
const plank = (drop: number) => ({ head: [12, 50 + drop], shoulder: [22, 52 + drop], hip: [55, 60 + drop], knee: [75, 68 + drop], ankle: [92, 80] }) as const;

export const SPECS: Record<Movement, Spec> = {
  squat: {
    start: { ...stand, elbow: [55, 30], wrist: [52, 22] },
    end: { head: [40, 28], shoulder: [40, 40], elbow: [46, 50], wrist: [42, 42], hip: [45, 68], knee: [64, 66], ankle: [52, 92] },
  },
  lunge: {
    start: { ...stand, elbow: [51, 38], wrist: [51, 52] },
    end: { head: [50, 28], shoulder: [50, 40], elbow: [51, 54], wrist: [51, 66], hip: [50, 62], knee: [70, 66], ankle: [70, 92] },
  },
  hinge: {
    start: { ...stand, elbow: [50, 38], wrist: [50, 52] },
    end: { ...hinged, elbow: [68, 62], wrist: [66, 76] },
  },
  bench: {
    start: { ...lying, elbow: [26, 44], wrist: [26, 30] },
    end: { ...lying, elbow: [32, 74], wrist: [26, 60] },
    bench: true,
  },
  pushup: {
    start: { ...plank(0), elbow: [22, 66], wrist: [22, 80] },
    end: { ...plank(18), elbow: [34, 78], wrist: [22, 80] },
  },
  overhead: {
    start: { head: [50, 16], shoulder: [50, 28], hip: [50, 56], knee: [51, 74], ankle: [50, 92], elbow: [44, 38], wrist: [47, 26] },
    end: { head: [50, 16], shoulder: [50, 28], hip: [50, 56], knee: [51, 74], ankle: [50, 92], elbow: [49, 16], wrist: [50, 4] },
  },
  row: {
    start: { ...hinged, elbow: [70, 62], wrist: [70, 76] },
    end: { ...hinged, elbow: [52, 50], wrist: [60, 58] },
  },
  pulldown: {
    start: { ...seated, elbow: [52, 30], wrist: [54, 14] },
    end: { ...seated, elbow: [56, 58], wrist: [58, 44] },
  },
  curl: {
    start: { ...stand, elbow: [52, 38], wrist: [52, 52] },
    end: { ...stand, elbow: [52, 38], wrist: [58, 24] },
  },
  extension: {
    start: { ...stand, elbow: [50, 12], wrist: [40, 22] },
    end: { ...stand, elbow: [50, 12], wrist: [50, 0] },
  },
  raise: {
    start: { ...stand, elbow: [51, 38], wrist: [51, 52] },
    end: { ...stand, elbow: [64, 23], wrist: [77, 24] },
  },
};

/** Which movement an exercise follows, from its slug. Null when none of our figures fits (a neutral placeholder is shown). */
const RULES: [RegExp, Movement][] = [
  [/push-up|dip|bench-dip/, 'pushup'],
  [/skull-crusher|triceps|overhead-dumbbell/, 'extension'],
  [/curl|hammer/, 'curl'],
  [/lateral-raise|front-raise|rear-delt|reverse-pec|face-pull|upright-row/, 'raise'],
  [/overhead-press|shoulder-press|arnold|kettlebell-press|landmine|military/, 'overhead'],
  [/pull-up|chin-up|pulldown/, 'pulldown'],
  [/row/, 'row'],
  [/bench-press|chest-press|dumbbell-fly|fly\b|pullover/, 'bench'],
  [/lunge|split-squat|step-up/, 'lunge'],
  [/squat|leg-press/, 'squat'],
  [/deadlift|good-morning|hip-thrust|back-extension|romanian|kettlebell-swing/, 'hinge'],
];

export function movementOf(slug: string): Movement | null {
  const s = slug.toLowerCase();
  return RULES.find(([re]) => re.test(s))?.[1] ?? null;
}

/** What the figure holds. */
export function propOf(slug: string, movement: Movement): Prop {
  const s = slug.toLowerCase();
  if (/push-up|dip|pull-up|chin-up|bodyweight|wall|pulldown|cable|band|machine|face-pull|superman|back-extension/.test(s)) return 'none';
  if (/barbell|ez-bar|bar\b|smith/.test(s)) return 'barbell';
  if (/dumbbell|kettlebell|goblet|hammer/.test(s)) return 'dumbbell';
  return movement === 'bench' || movement === 'squat' || movement === 'hinge' ? 'barbell' : 'none';
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The pose `t` of the way (0..1) from the start position to the end position. */
export function poseAt(movement: Movement, t: number): Pose {
  const { start, end } = SPECS[movement];
  const k = Math.min(1, Math.max(0, t));
  const out = {} as Record<Joint, readonly [number, number]>;
  for (const j of Object.keys(start) as Joint[]) out[j] = [lerp(start[j][0], end[j][0], k), lerp(start[j][1], end[j][1], k)];
  return out;
}

/** Where step `i` of `n` sits on the movement: the first step is the start position, the last the end position. */
export const phaseOf = (i: number, n: number): number => (n <= 1 ? 0 : Math.min(1, Math.max(0, i / (n - 1))));

export interface StepFigure {
  movement: Movement;
  prop: Prop;
  bench: boolean;
  pose: Pose;
}

/** One figure per step (start position → movement → end position), or null when we have no figure for this exercise. */
export function stepFigures(slug: string, stepCount: number): StepFigure[] | null {
  const movement = movementOf(slug);
  if (!movement || stepCount < 1) return null;
  const prop = propOf(slug, movement);
  const bench = SPECS[movement].bench === true;
  return Array.from({ length: stepCount }, (_, i) => ({ movement, prop, bench, pose: poseAt(movement, phaseOf(i, stepCount)) }));
}
