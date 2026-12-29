// Pure rules behind Quick log, so they are unit-tested without a renderer.

export const GLASS_ML = 250;
export const WATER_GOAL_ML = 3000;

/** 1750 → "1.75", 3000 → "3", 1500 → "1.5". */
export const litres = (ml: number): string => String(Number((ml / 1000).toFixed(2)));

/** Where the day starts, as an ISO instant: water counts from local midnight. */
export function startOfDay(now: Date): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

export const sumWater = (rows: readonly { ml: number }[]): number => rows.reduce((total, r) => total + Number(r.ml), 0);

/** How much is left to the goal (never below 0). */
export const waterLeft = (ml: number): number => Math.max(0, WATER_GOAL_ML - ml);

/** The change since the last weigh-in, one decimal, with its sign ("+0.4", "−0.2"); null without an earlier one. */
export function weightChange(now: number, before: number | null): string | null {
  if (before === null) return null;
  const d = Math.round((now - before) * 10) / 10;
  return d === 0 ? '0' : d > 0 ? `+${d}` : `−${Math.abs(d)}`;
}
