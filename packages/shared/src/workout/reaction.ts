import { epley } from './e1rm.ts';

// What the coach says on the live workout: a mood for the mascot and a line. The wording comes from the app's copy (one table
// per coach style); this decides which moment it is.

export type ReactionMood = 'happy' | 'cheer' | 'think';

export interface ReactionLines {
  before: (set: number, kg: number, lastKg: number) => string;
  up: () => string;
  down: () => string;
  lowReps: () => string;
  stronger: (moreKg: number, reps: number) => string;
  tooEasy: (reps: number) => string;
  tough: () => string;
  steady: (left: number) => string;
  allDone: (sets: number) => string;
  record: (kg: number) => string;
}

interface Lift {
  weightKg: number;
  reps: number;
}

export interface ReactionArgs {
  target: { sets: number; repsMin: number };
  /** The number of the set coming next (1-based); more than `target.sets` when the exercise is done. */
  set: number;
  /** The same exercise last time. */
  last?: Lift | null;
  /** What the steppers show. */
  kg: number;
  reps: number;
  /** The set just logged; without it the reaction is about what the steppers show. */
  logged?: Lift | null;
  /** The set just logged beat the best ever. */
  record?: boolean;
  say: ReactionLines;
}

export function coachReaction({ target, set, last, kg, reps, logged, record, say }: ReactionArgs): { mood: ReactionMood; line: string } {
  const out = (mood: ReactionMood, line: string) => ({ mood, line });
  if (logged) {
    if (record) return out('cheer', say.record(logged.weightKg));
    if (set > target.sets) return out('cheer', say.allDone(target.sets));
    if (logged.reps < 6) return out('think', say.tough());
    if (last && logged.weightKg > last.weightKg && logged.reps >= target.repsMin) return out('cheer', say.stronger(Math.round((logged.weightKg - last.weightKg) * 10) / 10, logged.reps));
    if (logged.reps >= 10) return out('cheer', say.tooEasy(logged.reps));
    return out('happy', say.steady(target.sets - set + 1));
  }
  if (reps < 6) return out('think', say.lowReps());
  if (last && kg > last.weightKg) return out('cheer', say.up());
  if (last && kg < last.weightKg) return out('happy', say.down());
  return out('happy', say.before(set, kg, last?.weightKg ?? 0));
}

/** True when the last of `sets` (one exercise, this workout) beat both the best before this workout and every earlier set. */
export function isRecordSet(sets: readonly Lift[], previousBest: number | undefined): boolean {
  const lastSet = sets.at(-1);
  if (!lastSet || !previousBest) return false;
  const e = epley(lastSet.weightKg, lastSet.reps);
  return e > previousBest + 1e-9 && sets.slice(0, -1).every((s) => epley(s.weightKg, s.reps) < e);
}

/** How much each answer to "How did it feel?" weighs on the 10-segment effort meter. Ratings run from 2 (hard) to 5 (too easy). */
const EFFORT_OF_RATING: Record<number, number> = { 1: 10, 2: 9, 3: 8, 4: 6, 5: 5 };

/** 1–10: what the person answered, else the average effort (RPE) they logged, else unknown. */
export function effortScore(rating: number | undefined, rpes: readonly (number | undefined)[]): number | null {
  if (rating) return EFFORT_OF_RATING[rating] ?? null;
  const known = rpes.filter((v): v is number => typeof v === 'number');
  if (known.length === 0) return null;
  return Math.min(10, Math.max(1, Math.round(known.reduce((a, b) => a + b, 0) / known.length)));
}
