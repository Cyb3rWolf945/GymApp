/** Pure helpers for the profile header: name, join month, stats and badge unlock rules. No React, so it is unit-testable. */
import { bodyShape } from '@gymapp/shared';

export type ProfileBadge = 'first10' | 'earlyBird' | 'proteinPro' | 'thirtyDays';
export const PROFILE_BADGES: readonly ProfileBadge[] = ['first10', 'earlyBird', 'proteinPro', 'thirtyDays'];

/** The name to show: the profile's display name, then the email prefix, then "You". Never invents one. */
export function profileName(displayName: string | null | undefined, email: string | null | undefined): string {
  const name = displayName?.trim();
  if (name) return name;
  const prefix = email?.split('@')[0]?.trim();
  if (prefix) return prefix;
  return '';
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "November 2026" for a joined timestamp, or null when there is none (or it is not a date). */
export function joinedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** The stats strip: real numbers when they are known, `—` when not. Never a made-up value. */
export interface ProfileStats {
  /** Finished workouts (null = still loading or failed). */
  workouts: number | null;
  /** The best run of scheduled days with a workout (0 when unknown). */
  streak: number;
  /** The weight change since the first logged entry, as a signed kg string (null when there is nothing to compare). */
  change: string | null;
}

const DASH = '—';

/** The three strip values, as strings: never empty, `—` when there is no data. */
export function statValues(stats: ProfileStats): { workouts: string; streak: string; sinceStart: string } {
  return {
    workouts: stats.workouts === null ? DASH : String(stats.workouts),
    streak: stats.streak > 0 ? String(stats.streak) : DASH,
    sinceStart: stats.change ?? DASH,
  };
}

/** "−1.8 kg", "+0.4 kg" or "0 kg" for the weight change from the first to the last logged reading. */
export function weightChangeLabel(weights: readonly { kg: number }[]): string | null {
  if (weights.length < 2) return null;
  const first = weights[0].kg;
  const last = weights[weights.length - 1].kg;
  const delta = Math.round((last - first) * 10) / 10;
  if (delta === 0) return '0 kg';
  const sign = delta < 0 ? '−' : '+';
  return `${sign}${Math.abs(delta).toFixed(1)} kg`;
}

/** Which badges are earned from the real stats: only rules the data can prove. */
export interface BadgeInputs {
  workouts: number | null;
  /** Days in a row with nothing missed. */
  streak: number;
}

export function earnedBadges({ workouts, streak }: BadgeInputs): Record<ProfileBadge, boolean> {
  return {
    first10: (workouts ?? 0) >= 10,
    earlyBird: false,
    proteinPro: false,
    thirtyDays: streak >= 30,
  };
}

/** The figure's build from the answers: the same proportions as the onboarding preview, without any invented data. */
export function figureShape(sex: string | undefined, heightCm: number | undefined, weightKg: number | undefined) {
  return bodyShape({ sex, heightCm, weightKg });
}
