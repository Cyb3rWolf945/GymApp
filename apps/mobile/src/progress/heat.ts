import { mixColors } from '../theme';

/** Fill colour for an intensity (0 to 1): along the palette's heat ramp (base tone, then up through the accent to the hottest). */
export function heatPaint(cur: number, heatRamp: readonly string[]): { fill: string; opacity: number } {
  const pos = Math.max(0, Math.min(1, cur)) * (heatRamp.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(heatRamp.length - 1, lo + 1);
  return { fill: mixColors(heatRamp[lo], heatRamp[hi], pos - lo), opacity: 1 };
}
