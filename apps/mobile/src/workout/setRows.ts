import { en } from '../copy/en';

const t = en.workout;

/** "40 kg × 10", or "10 reps" without a weight. `reps` may be a range ("8–10"). */
export function setText(weightKg: number, reps: number | string): string {
  return weightKg > 0 ? `${weightKg} kg × ${reps}` : `${reps} reps`;
}

/** The planned reps: "10", or "8–10" for a range. */
export function targetReps(min: number, max: number): string {
  return min === max || max <= 0 ? String(min) : `${min}–${max}`;
}

export type SetRowState = 'done' | 'current' | 'upcoming';

/**
 * The main line and the small line of one planned set in the logger. Done: what was logged. Current: what is dialled
 * in. Upcoming: its target (with the weight dialled in, if any). Only the set right after the current one says "Up next".
 */
export function setRowText(p: {
  state: SetRowState;
  logged?: { weightKg: number; reps: number } | null;
  weightKg: number;
  reps: number;
  repsMin: number;
  repsMax: number;
  isNext: boolean;
  lastTime?: string;
}): { main: string; meta?: string } {
  if (p.state === 'done' && p.logged) return { main: setText(p.logged.weightKg, p.logged.reps), meta: p.lastTime };
  if (p.state === 'current') return { main: setText(p.weightKg, p.reps), meta: p.lastTime };
  const main = setText(p.weightKg, targetReps(p.repsMin, p.repsMax));
  if (!p.isNext) return { main, meta: p.lastTime };
  return { main, meta: p.lastTime ? `${t.upNext} · ${p.lastTime}` : t.upNext };
}
