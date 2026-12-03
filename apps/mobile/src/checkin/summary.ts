import type { IconName } from '../ui';

/** The five levels of a 1–5 question: a short label and an icon each, lowest first. */
export interface ScaleLevel {
  label: string;
  icon: IconName;
}

/** What the check-in screen shows after saving: short lines, in the order of the questions. Empty values are left out. */
export function checkinSummary(args: {
  weightKg: number | null;
  energy: ScaleLevel | null;
  sleep: ScaleLevel | null;
  workoutsDone: number;
  workoutsPlanned: number;
  note: string;
  labels: { weight: (kg: number) => string; energy: string; sleep: string; workouts: (done: number, planned: number) => string; note: string };
}): { key: string; label: string; value: string }[] {
  const rows: { key: string; label: string; value: string }[] = [];
  if (args.weightKg !== null) rows.push({ key: 'weight', label: args.labels.weight(args.weightKg), value: '' });
  if (args.energy) rows.push({ key: 'energy', label: args.labels.energy, value: args.energy.label });
  if (args.sleep) rows.push({ key: 'sleep', label: args.labels.sleep, value: args.sleep.label });
  rows.push({ key: 'workouts', label: args.labels.workouts(args.workoutsDone, args.workoutsPlanned), value: '' });
  const note = args.note.trim();
  if (note) rows.push({ key: 'note', label: args.labels.note, value: note });
  return rows;
}

/** A 1–5 answer from the chosen tile index (0–4), or null when nothing is chosen. */
export const scaleValue = (index: number | null): number | null => (index === null || index < 0 || index > 4 ? null : index + 1);
