import type { MuscleId } from '../catalog/catalog.ts';
import type { SetRecord } from '../progress/lifts.ts';
import { epley } from '../workout/e1rm.ts';
import type { MuscleRoles } from './detail.ts';

// The exercise how-to page: which phase of the movement a step is, which parts of the little body light up, and the best set.

export type DemoPhase = 'setup' | 'move' | 'finish';

/** The first step sets up, the last finishes, everything between is the movement. */
export const demoPhase = (step: number, steps: number): DemoPhase => (step <= 0 ? 'setup' : step >= steps - 1 ? 'finish' : 'move');

/** The parts of the flat body drawing. */
export type BodyRegion = 'neck' | 'shoulders' | 'chest' | 'upperBack' | 'arms' | 'forearms' | 'core' | 'lowerBack' | 'glutes' | 'thighs' | 'calves';

export const REGION_OF_MUSCLE: Record<MuscleId, BodyRegion> = {
  pectoralis_major: 'chest',
  pectoralis_minor: 'chest',
  serratus_anterior: 'chest',
  deltoid_anterior: 'shoulders',
  deltoid_lateral: 'shoulders',
  deltoid_posterior: 'shoulders',
  trapezius: 'upperBack',
  rhomboids: 'upperBack',
  latissimus_dorsi: 'upperBack',
  erector_spinae: 'lowerBack',
  rectus_abdominis: 'core',
  obliques: 'core',
  transversus_abdominis: 'core',
  biceps_brachii: 'arms',
  brachialis: 'arms',
  triceps_brachii: 'arms',
  forearm_flexors: 'forearms',
  forearm_extensors: 'forearms',
  quadriceps: 'thighs',
  hamstrings: 'thighs',
  hip_adductors: 'thighs',
  hip_flexors: 'thighs',
  gluteus_maximus: 'glutes',
  gluteus_medius: 'glutes',
  gastrocnemius: 'calves',
  soleus: 'calves',
  tibialis_anterior: 'calves',
  neck_flexors: 'neck',
};

/** Which regions to paint: a region worked as a main muscle stays "main" even when a helper shares it. */
export function paintedRegions(roles: MuscleRoles): Map<BodyRegion, 'main' | 'helps'> {
  const out = new Map<BodyRegion, 'main' | 'helps'>();
  for (const m of roles.secondary) out.set(REGION_OF_MUSCLE[m], 'helps');
  for (const m of roles.primary) out.set(REGION_OF_MUSCLE[m], 'main');
  return out;
}

export interface BestSet {
  weightKg: number;
  reps: number;
  /** YYYY-MM-DD. */
  date: string;
}

/** The logged set with the highest estimated one-rep max, or null. */
export function bestSet(sets: readonly SetRecord[], slug: string): BestSet | null {
  let best: (BestSet & { e1rm: number }) | null = null;
  for (const s of sets) {
    const e = s.slug === slug ? epley(s.weightKg, s.reps) : 0;
    if (e > 0 && (!best || e > best.e1rm)) best = { weightKg: s.weightKg, reps: s.reps, date: s.loggedAt.slice(0, 10), e1rm: e };
  }
  return best ? { weightKg: best.weightKg, reps: best.reps, date: best.date } : null;
}
