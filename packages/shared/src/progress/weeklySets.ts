// Weekly-set volume: a general guideline for muscle growth, not medical advice.

/** A common guideline for muscle growth: 10 to 20 working sets per muscle per week. */
export const WEEKLY_SETS_GUIDE = { min: 10, max: 20 } as const;

export type WeeklySetsStatus = 'none' | 'below' | 'in_range' | 'above';

/**
 * Where a muscle's set count sits against the guideline. Negative counts read as 0 and fractions round down,
 * so the boundaries land where a person would expect them.
 */
export function weeklySetsStatus(sets: number): WeeklySetsStatus {
  const n = Math.max(0, Math.floor(sets));
  if (n <= 0) return 'none';
  if (n < WEEKLY_SETS_GUIDE.min) return 'below';
  if (n <= WEEKLY_SETS_GUIDE.max) return 'in_range';
  return 'above';
}
