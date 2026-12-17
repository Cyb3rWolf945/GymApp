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

// ---- iOS controls (iOS look, part 3)

export type ButtonSize = 'small' | 'medium' | 'large';
/** iOS button sizes: the visible height, the corner shape and the text style. Small and medium are capsules, large a rounded rectangle. */
export const BUTTON_SIZES: Record<ButtonSize, { minHeight: number; paddingX: number; capsule: boolean; fontSize: number; lineHeight: number }> = {
  small: { minHeight: 34, paddingX: 14, capsule: true, fontSize: 15, lineHeight: 20 },
  medium: { minHeight: 44, paddingX: 18, capsule: true, fontSize: 17, lineHeight: 22 },
  large: { minHeight: 52, paddingX: 24, capsule: false, fontSize: 17, lineHeight: 22 },
};
/** A pressed button dims to this opacity (iOS dims instead of changing colour). */
export const PRESSED_OPACITY = 0.7;
/** Extra reach around a control so a small button is still a 44-point tap target. */
export const BUTTON_HIT_SLOP = 5;

/** The size of a switch (iOS: 51 × 31 with a 27 point thumb) and how far the thumb travels. */
export const SWITCH = { width: 51, height: 31, thumb: 27, inset: 2 } as const;
export const switchTravel = SWITCH.width - SWITCH.thumb - SWITCH.inset * 2;
/** How much of the secondary label colour the off track takes over the page colour: enough for 3:1 against the page in both themes. */
export const SWITCH_OFF_MIX = 0.75;

// ---- wheel picker

/** The row a wheel stopped on, from its scroll offset (clamped to the list). */
export function wheelIndexAt(offset: number, itemHeight: number, count: number): number {
  if (count <= 0 || !(itemHeight > 0)) return 0;
  return clamp(Math.round(offset / itemHeight), 0, count - 1);
}
/** The scroll offset that puts row `index` in the middle of the wheel. */
export const wheelOffset = (index: number, itemHeight: number): number => Math.max(0, index) * itemHeight;
/** The next row for an arrow key or an accessibility action: stops at both ends (a wheel does not wrap). */
export const wheelStep = (index: number, dir: 1 | -1, count: number): number => clamp(index + dir, 0, Math.max(0, count - 1));

/** The numbers of a wheel: `min` to `max` in `step`s, rounded to the step's decimals (no 0.30000000000000004). */
export function wheelNumbers(min: number, max: number, step: number): number[] {
  if (!(step > 0) || max < min) return [];
  const decimals = (String(step).split('.')[1] ?? '').length;
  const out: number[] = [];
  for (let i = 0; min + i * step <= max + 1e-9; i++) out.push(Number((min + i * step).toFixed(decimals)));
  return out;
}

/** The wheel's own value nearest to `value` (a stored 72.3 kg on a 0.5 kg wheel shows 72.5); the first row when the wheel is empty. */
export function nearestWheelValue(numbers: readonly number[], value: number): number {
  let best = numbers[0] ?? value;
  for (const n of numbers) if (Math.abs(n - value) < Math.abs(best - value)) best = n;
  return best;
}
