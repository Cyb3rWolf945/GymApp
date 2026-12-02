import { MUSCLE_IDS, type MuscleId } from '../catalog/catalog.ts';
import { DEEP_MUSCLE_REGION, bodyRegions } from '../bodymap/index.ts';
import { e1rmTrend, type SetRecord } from './lifts.ts';
import { PRIMARY_WEIGHT, SECONDARY_WEIGHT, type MuscleSet, muscleLabel } from './muscles.ts';

// "Most developed" per muscle: effective sets over the last weeks, lifted by how much the main lifts for that muscle went up.
// Deterministic and pure; scores are normalised against the user's own best muscle, so they say where you are strongest.

/** Weeks of history that count. */
export const DEVELOPMENT_WEEKS = 10;
/** How much a rising e1RM can add: +30% on the sets (a lift up by 30% or more). */
export const TREND_BONUS_MAX = 0.3;
const DAY = 86_400_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

export interface Development {
  /** 0 to 1 for every muscle in the catalog; the best muscle is 1. All 0 when there is no history. */
  scores: Map<MuscleId, number>;
  /** The three highest, best first (only muscles that were trained). */
  top: MuscleId[];
  /** The three lowest of the muscles the map draws, lowest first (ties by name). */
  roomToGrow: MuscleId[];
  /** No sets in the window: show an empty state, not a heatmap. */
  empty: boolean;
}

const isMuscle = (m: string): m is MuscleId => (MUSCLE_IDS as readonly string[]).includes(m);
const drawn = (): MuscleId[] => [...new Set([...bodyRegions('front'), ...bodyRegions('back')].map((r) => r.muscle))];

/** How far an exercise's e1RM rose across the window (0 to TREND_BONUS_MAX); 0 when it is flat, falling or has under two points. */
function trendBonus(records: readonly SetRecord[], slug: string, since: number): number {
  const points = e1rmTrend(records.filter((r) => Date.parse(r.loggedAt) >= since), slug);
  if (points.length < 2) return 0;
  const first = points[0].e1rm;
  const last = points[points.length - 1].e1rm;
  if (!(first > 0)) return 0;
  return Math.max(0, Math.min(TREND_BONUS_MAX, (last - first) / first));
}

/** Scores per muscle from the logged sets (with the muscles each exercise works) and the lift records. Unknown muscle ids are ignored. */
export function developmentScores(sets: readonly MuscleSet[], records: readonly SetRecord[], now = new Date()): Development {
  const since = now.getTime() - DEVELOPMENT_WEEKS * 7 * DAY;
  const raw = new Map<MuscleId, number>();
  const bonus = new Map<string, number>();
  for (const s of sets) {
    const at = Date.parse(s.loggedAt);
    if (!Number.isFinite(at) || at < since || at > now.getTime()) continue;
    if (!bonus.has(s.slug)) bonus.set(s.slug, trendBonus(records, s.slug, since));
    for (const m of s.muscles) {
      if (!isMuscle(m.muscle)) continue;
      const w = m.role === 'primary' ? PRIMARY_WEIGHT : SECONDARY_WEIGHT;
      raw.set(m.muscle, (raw.get(m.muscle) ?? 0) + w * (1 + (bonus.get(s.slug) ?? 0)));
    }
  }
  // A deep muscle shows through the visible one it heats (the same rule as the map).
  for (const [deep, targets] of Object.entries(DEEP_MUSCLE_REGION)) {
    const v = raw.get(deep as MuscleId) ?? 0;
    for (const t of targets ?? []) raw.set(t, Math.max(raw.get(t) ?? 0, v));
  }
  const max = Math.max(0, ...raw.values());
  const scores = new Map<MuscleId, number>(MUSCLE_IDS.map((id) => [id, max > 0 ? round2((raw.get(id) ?? 0) / max) : 0]));
  if (max <= 0) return { scores, top: [], roomToGrow: [], empty: true };
  const byScore = (a: MuscleId, b: MuscleId) => (scores.get(b)! - scores.get(a)!) || muscleLabel(a).localeCompare(muscleLabel(b));
  const visible = drawn();
  const top = visible.filter((m) => (scores.get(m) ?? 0) > 0).sort(byScore).slice(0, 3);
  const roomToGrow = [...visible].sort((a, b) => -byScore(a, b)).slice(0, 3);
  return { scores, top, roomToGrow, empty: false };
}
