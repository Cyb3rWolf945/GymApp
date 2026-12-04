import { weekStartKey } from '../checkin/checkin.ts';

// Weekly training volume (kg lifted) for the Progress chart. Weeks start on Monday, like the weekly check-in.

export interface WeekVolume {
  /** `YYYY-MM-DD` of the Monday that starts the week. */
  weekStart: string;
  /** Total kg lifted that week (0 for a week with no workouts: a gap in the chart). */
  volume: number;
  sessions: number;
  /** The week that contains `now`. */
  current: boolean;
}

export const VOLUME_WEEKS = 10;
export const AVERAGE_WEEKS = 4;

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The Mondays of the last `weeks` weeks, oldest first, the last one being the week of `now`. */
export function weekStarts(now: Date, weeks = VOLUME_WEEKS): string[] {
  const [y, m, d] = weekStartKey(now).split('-').map(Number) as [number, number, number];
  return Array.from({ length: weeks }, (_, i) => key(new Date(y, m - 1, d - 7 * (weeks - 1 - i))));
}

/** Weekly volume of the last `weeks` weeks from finished workouts (`startedAt` is an ISO time). Empty weeks are kept, with 0. */
export function weeklyVolumes(workouts: readonly { startedAt: string; volume: number }[], now: Date, weeks = VOLUME_WEEKS): WeekVolume[] {
  const starts = weekStarts(now, weeks);
  const byWeek = new Map(starts.map((s) => [s, { volume: 0, sessions: 0 }]));
  for (const w of workouts) {
    const when = new Date(w.startedAt);
    if (Number.isNaN(when.getTime()) || !(w.volume > 0)) continue; // a workout with nothing logged is not a session of lifting
    const slot = byWeek.get(weekStartKey(when));
    if (!slot) continue;
    slot.volume += w.volume;
    slot.sessions += 1;
  }
  return starts.map((weekStart, i) => ({ weekStart, volume: Math.round(byWeek.get(weekStart)!.volume), sessions: byWeek.get(weekStart)!.sessions, current: i === starts.length - 1 }));
}

/** Average weekly volume over the last `n` weeks (empty weeks count as 0). Null when there are no weeks. */
export function averageVolume(weeks: readonly WeekVolume[], n = AVERAGE_WEEKS): number | null {
  const last = weeks.slice(-n);
  return last.length ? Math.round(last.reduce((a, w) => a + w.volume, 0) / last.length) : null;
}

/** This week against last week, in percent (rounded). Null when last week has no volume to compare with. */
export function weekOverWeek(weeks: readonly WeekVolume[]): { thisWeek: number; lastWeek: number; changePercent: number | null } | null {
  if (weeks.length < 2) return null;
  const thisWeek = weeks[weeks.length - 1]!.volume;
  const lastWeek = weeks[weeks.length - 2]!.volume;
  return { thisWeek, lastWeek, changePercent: lastWeek > 0 ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null };
}

/** Rounded kilograms for a chart: `950 kg`, `12.4k kg`, `120k kg`. */
export function formatVolumeKg(kg: number): string {
  const v = Math.max(0, Math.round(kg));
  if (v < 1000) return `${v} kg`;
  const k = v / 1000;
  return `${k >= 100 ? Math.round(k) : Math.round(k * 10) / 10}k kg`;
}

/** A neat top for the chart's y axis (1, 2, 2.5, 5 or 10 times a power of ten) so the axis labels are round. */
export function niceCeiling(max: number): number {
  if (!(max > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 2, 2.5, 5, 10]) if (max <= m * p) return m * p;
  return 10 * p;
}

/** Workouts and total volume (kg) from the last `days` days (the day itself counts), for the stat tiles. */
export function periodTotals(workouts: readonly { startedAt: string; volume: number }[], now: Date, days: number): { workouts: number; volume: number } {
  const from = now.getTime() - days * 86_400_000;
  const inside = workouts.filter((w) => new Date(w.startedAt).getTime() >= from && new Date(w.startedAt).getTime() <= now.getTime());
  return { workouts: inside.length, volume: inside.reduce((sum, w) => sum + w.volume, 0) };
}
