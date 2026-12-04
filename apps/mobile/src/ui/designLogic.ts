// Pure helpers behind the design-system components (PageHeader, SegmentedControl, StatGrid, ProgressRing), unit-tested without a renderer.
import { clamp } from './logic';

/** The index of the selected option, or 0 when the value is not in the list (so the highlight never points nowhere). */
export function segmentIndex(values: readonly string[], value: string): number {
  const i = values.indexOf(value);
  return i < 0 ? 0 : i;
}

/** The option an arrow key moves to: wraps around at both ends. */
export function segmentStep(count: number, index: number, dir: 1 | -1): number {
  return count > 0 ? (index + dir + count) % count : 0;
}

/** Left edge and width of the sliding highlight, as fractions of the track (equal-width segments). */
export function segmentHighlight(count: number, index: number): { left: number; width: number } {
  if (count <= 0) return { left: 0, width: 0 };
  const width = 1 / count;
  return { left: clamp(index, 0, count - 1) * width, width };
}

/** A long value ends in an ellipsis instead of pushing the chevron out of the row. */
export function truncateValue(value: string, max: number): string {
  if (max <= 0) return '';
  const chars = [...value];
  return chars.length <= max ? value : `${chars.slice(0, Math.max(1, max - 1)).join('').trimEnd()}…`;
}

/** Stat tiles per row: 2 on a phone, 4 from desktop width. */
export function statColumns(width: number): 2 | 4 {
  return width >= 900 ? 4 : 2;
}

/** The share of a ring that is filled, 0..1 (a goal of 0 is an empty ring, never a divide by zero). */
export function ringFraction(value: number, goal: number): number {
  return goal > 0 ? clamp(value / goal, 0, 1) : 0;
}

/** A whole-number percentage for the middle of a ring. */
export const ringPercent = (value: number, goal: number): number => Math.round(ringFraction(value, goal) * 100);
