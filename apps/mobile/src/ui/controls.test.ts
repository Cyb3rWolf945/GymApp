import { describe, expect, it } from 'vitest';
import { contrastRatio, mixColors, palettes } from '../theme/tokens';
import { BUTTON_HIT_SLOP, BUTTON_SIZES, PRESSED_OPACITY, SWITCH, SWITCH_OFF_MIX, switchTravel, wheelIndexAt, wheelNumbers, wheelOffset, wheelStep } from './designLogic';

describe('button sizes (iOS)', () => {
  it('large is 52, medium 44 and small 34, and every size is at least a 44-point tap target with its hit slop', () => {
    expect(Object.fromEntries(Object.entries(BUTTON_SIZES).map(([k, v]) => [k, v.minHeight]))).toEqual({ small: 34, medium: 44, large: 52 });
    for (const [name, s] of Object.entries(BUTTON_SIZES)) expect(s.minHeight + BUTTON_HIT_SLOP * 2, name).toBeGreaterThanOrEqual(44);
  });
  it('small and medium are capsules, large a rounded rectangle, and text is never below 15', () => {
    expect(BUTTON_SIZES.small.capsule && BUTTON_SIZES.medium.capsule).toBe(true);
    expect(BUTTON_SIZES.large.capsule).toBe(false);
    for (const s of Object.values(BUTTON_SIZES)) expect(s.fontSize).toBeGreaterThanOrEqual(15);
  });
  it('a pressed button dims, but stays readable', () => {
    expect(PRESSED_OPACITY).toBeLessThan(1);
    expect(PRESSED_OPACITY).toBeGreaterThanOrEqual(0.5);
  });
});

describe.each(['dark', 'light'] as const)('%s: button and switch colours', (scheme) => {
  const c = palettes[scheme];
  it('every button style has readable text (4.5:1): filled, tinted, grey, plain and destructive', () => {
    const pairs: [string, string, string][] = [
      ['filled', c.onAccent, c.accent],
      ['tinted', c.tint, c.accentSubtle],
      ['grey', c.label, c.surfaceAlt],
      ['destructive', c.onDanger, c.systemRed],
    ];
    for (const [name, fg, bg] of pairs) expect(contrastRatio(fg, bg), name).toBeGreaterThanOrEqual(4.5);
    for (const bg of [c.background, c.surface]) expect(contrastRatio(c.tint, bg), `plain on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
  it('the switch track and thumb stand out: the off track against the page (3:1), and the thumb against its track', () => {
    const off = mixColors(c.background, c.secondaryLabel, SWITCH_OFF_MIX);
    expect(contrastRatio(off, c.background)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(off, c.secondaryGroupedBackground)).toBeGreaterThanOrEqual(3);
    const thumbOff = scheme === 'dark' ? c.label : c.secondaryGroupedBackground;
    expect(contrastRatio(thumbOff, off)).toBeGreaterThanOrEqual(1.5);
    expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5); // the on thumb on the on track
  });
  it('the segmented control: the chosen label on the thumb and the others on the track are readable', () => {
    const thumb = scheme === 'dark' ? c.border : c.secondaryGroupedBackground;
    expect(contrastRatio(c.label, thumb)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.secondaryLabel, c.surfaceAlt)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('switch size', () => {
  it('is 51 × 31 with a 27 point thumb that travels to the other end', () => {
    expect([SWITCH.width, SWITCH.height, SWITCH.thumb]).toEqual([51, 31, 27]);
    expect(switchTravel).toBe(SWITCH.width - SWITCH.thumb - SWITCH.inset * 2);
    expect(switchTravel).toBeGreaterThan(0);
  });
});

describe('wheel picker', () => {
  it('finds the row the wheel stopped on, clamped to the list', () => {
    expect(wheelIndexAt(0, 44, 10)).toBe(0);
    expect(wheelIndexAt(88, 44, 10)).toBe(2);
    expect(wheelIndexAt(100, 44, 10)).toBe(2); // between rows: the nearest
    expect(wheelIndexAt(9999, 44, 10)).toBe(9);
    expect(wheelIndexAt(-40, 44, 10)).toBe(0);
    expect(wheelIndexAt(50, 44, 0)).toBe(0);
    expect(wheelIndexAt(50, 0, 10)).toBe(0);
  });
  it('puts a row in the middle, and steps by one and stops at the ends', () => {
    expect(wheelOffset(3, 44)).toBe(132);
    expect(wheelOffset(-2, 44)).toBe(0);
    expect(wheelStep(0, -1, 5)).toBe(0);
    expect(wheelStep(4, 1, 5)).toBe(4);
    expect(wheelStep(2, 1, 5)).toBe(3);
    expect(wheelStep(2, -1, 5)).toBe(1);
  });
  it('builds a list of numbers without floating point noise', () => {
    expect(wheelNumbers(1, 5, 1)).toEqual([1, 2, 3, 4, 5]);
    expect(wheelNumbers(20, 30, 2.5)).toEqual([20, 22.5, 25, 27.5, 30]);
    expect(wheelNumbers(0, 0.3, 0.1)).toEqual([0, 0.1, 0.2, 0.3]);
    expect(wheelNumbers(5, 1, 1)).toEqual([]);
    expect(wheelNumbers(1, 5, 0)).toEqual([]);
  });
});
