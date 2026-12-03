import type { WorkoutPlan } from '../ai/schemas.ts';

export interface SwapRow {
  day_index: number;
  from_slug: string;
  to_slug: string;
  created_at: string;
}

/**
 * Apply the user's swaps on top of the generated plan, oldest first. A swap only applies if its
 * `from_slug` is still in that day, so chains (A → B, then B → C) work and stale rows are ignored.
 */
export function applySwaps(plan: WorkoutPlan, swaps: readonly SwapRow[]): WorkoutPlan {
  const days = plan.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) }));
  const ordered = [...swaps].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const s of ordered) {
    const day = days[s.day_index];
    const ex = day?.exercises.find((e) => e.exerciseSlug === s.from_slug);
    if (ex) ex.exerciseSlug = s.to_slug;
  }
  return { ...plan, days };
}

/** An exercise swapped out at least this many times is a pattern, not a one-off. */
export const SWAP_SIGNAL_THRESHOLD = 2;

/** Slugs the user keeps swapping out ("always swaps lunges"), most swapped first. */
export function swapSignals(swaps: readonly Pick<SwapRow, 'from_slug'>[], threshold = SWAP_SIGNAL_THRESHOLD): string[] {
  const counts = new Map<string, number>();
  for (const s of swaps) counts.set(s.from_slug, (counts.get(s.from_slug) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, n]) => n >= threshold)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([slug]) => slug);
}

/**
 * `swapSignals` restricted to slugs that exist in the exercise catalog. The planner prompt must only
 * ever see catalog slugs (defence in depth: the database also enforces this on `plan_swaps`).
 */
export function knownSwapSignals(
  swaps: readonly Pick<SwapRow, 'from_slug'>[],
  catalogSlugs: ReadonlySet<string> | readonly string[],
  threshold = SWAP_SIGNAL_THRESHOLD,
): string[] {
  const known = catalogSlugs instanceof Set ? catalogSlugs : new Set(catalogSlugs);
  return swapSignals(swaps, threshold).filter((slug) => known.has(slug));
}

export interface ExerciseEditRow {
  day_index: number;
  exercise_slug: string;
  sets: number;
  reps_min: number;
  reps_max: number;
  created_at: string;
}

/** The plan schema's own limits: an edited plan passes the same validation as a generated one. */
export const EDIT_LIMITS = { sets: { min: 1, max: 8 }, reps: { min: 1, max: 50 } } as const;

const inRange = (v: number, r: { min: number; max: number }) => Number.isInteger(v) && v >= r.min && v <= r.max;

/** Whether these sets and reps are inside the safe bounds (and the reps range is not backwards). */
export const validExerciseEdit = (sets: number, repsMin: number, repsMax: number): boolean =>
  inRange(sets, EDIT_LIMITS.sets) && inRange(repsMin, EDIT_LIMITS.reps) && inRange(repsMax, EDIT_LIMITS.reps) && repsMin <= repsMax;

/**
 * Apply the user's sets and reps edits on top of the plan (after the swaps), newest edit of an exercise first. An edit applies
 * only to the exercise that is in that day now, so an edit of an exercise that was swapped out is ignored; an edit outside
 * the bounds is ignored too.
 */
export function applyExerciseEdits(plan: WorkoutPlan, edits: readonly ExerciseEditRow[]): WorkoutPlan {
  const days = plan.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) }));
  const ordered = [...edits].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const e of ordered) {
    if (!validExerciseEdit(e.sets, e.reps_min, e.reps_max)) continue;
    const ex = days[e.day_index]?.exercises.find((x) => x.exerciseSlug === e.exercise_slug);
    if (ex) {
      ex.sets = e.sets;
      ex.repsMin = e.reps_min;
      ex.repsMax = e.reps_max;
    }
  }
  return { ...plan, days };
}
