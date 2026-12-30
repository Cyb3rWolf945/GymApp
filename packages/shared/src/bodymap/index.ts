import { MUSCLE_IDS, type MuscleId } from '../catalog/catalog.ts';

export * from './model3d.ts';

export type MapView = 'front' | 'back';

/** The muscles the 3D body shows on each side, top to bottom. Many appear on both; the order is the one the sheet's arrows step through. */
export const MUSCLES_BY_VIEW: Record<MapView, readonly MuscleId[]> = {
  front: ['neck_flexors', 'trapezius', 'deltoid_anterior', 'pectoralis_major', 'deltoid_lateral', 'serratus_anterior', 'biceps_brachii', 'brachialis', 'rectus_abdominis', 'obliques', 'forearm_flexors', 'hip_flexors', 'hip_adductors', 'quadriceps', 'tibialis_anterior'],
  back: ['deltoid_posterior', 'trapezius', 'rhomboids', 'triceps_brachii', 'latissimus_dorsi', 'erector_spinae', 'forearm_extensors', 'gluteus_medius', 'gluteus_maximus', 'hamstrings', 'gastrocnemius', 'soleus'],
};

/** Every muscle the body shows, once. */
export const drawnMuscles = (): MuscleId[] => [...new Set([...MUSCLES_BY_VIEW.front, ...MUSCLES_BY_VIEW.back])];

/**
 * Deep muscles have no mesh of their own: their sets heat a visible one. The muscle shows the larger of its own
 * sets and those of the muscles that point at it.
 */
export const DEEP_MUSCLE_REGION: Partial<Record<MuscleId, readonly MuscleId[]>> = {
  transversus_abdominis: ['rectus_abdominis', 'obliques'],
  pectoralis_minor: ['pectoralis_major'],
};

/** Every muscle id in the catalog is either shown on the body or has a rule above. */
export function unmappedMuscles(): MuscleId[] {
  const drawn = new Set<string>(drawnMuscles());
  return MUSCLE_IDS.filter((id) => !drawn.has(id) && !DEEP_MUSCLE_REGION[id]);
}

/** Sets shown on a muscle: its own, or those of a deep muscle that heats it, whichever is larger. */
export function regionSets(region: MuscleId, setsOf: (m: MuscleId) => number): number {
  let best = setsOf(region);
  for (const [deep, targets] of Object.entries(DEEP_MUSCLE_REGION)) if (targets?.includes(region)) best = Math.max(best, setsOf(deep as MuscleId));
  return best;
}
export * from './goal.ts';
