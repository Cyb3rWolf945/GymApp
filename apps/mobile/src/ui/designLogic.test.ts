import { describe, expect, it } from 'vitest';
import { nearestWheelValue, ringFraction, ringPercent, segmentHighlight, segmentIndex, segmentStep, statColumns, truncateValue, wheelNumbers } from './designLogic';

describe('segmented control', () => {
  const values = ['days', 'weeks', 'months', 'all'];
  it('selects by value, falling back to the first option', () => {
    expect(segmentIndex(values, 'months')).toBe(2);
    expect(segmentIndex(values, 'nope')).toBe(0);
  });
  it('arrow keys wrap around', () => {
    expect(segmentStep(4, 3, 1)).toBe(0);
    expect(segmentStep(4, 0, -1)).toBe(3);
    expect(segmentStep(0, 0, 1)).toBe(0);
  });
  it('the highlight covers one equal segment', () => {
    expect(segmentHighlight(4, 1)).toEqual({ left: 0.25, width: 0.25 });
    expect(segmentHighlight(0, 0)).toEqual({ left: 0, width: 0 });
    expect(segmentHighlight(2, 9).left).toBe(0.5);
  });
});

describe('truncateValue', () => {
  it('keeps short values and ellipsises long ones', () => {
    expect(truncateValue('Metric', 10)).toBe('Metric');
    expect(truncateValue('Monday, Wednesday, Friday', 10)).toBe('Monday, W…');
    expect(truncateValue('abc', 0)).toBe('');
    expect([...truncateValue('x'.repeat(30), 8)].length).toBe(8);
  });
});

describe('stat grid and ring', () => {
  it('2 columns on a phone, 4 on desktop', () => {
    expect(statColumns(375)).toBe(2);
    expect(statColumns(768)).toBe(2);
    expect(statColumns(1440)).toBe(4);
  });
  it('the ring fraction is clamped and safe for a zero goal', () => {
    expect(ringFraction(50, 200)).toBe(0.25);
    expect(ringFraction(300, 200)).toBe(1);
    expect(ringFraction(-5, 200)).toBe(0);
    expect(ringFraction(5, 0)).toBe(0);
    expect(ringPercent(1, 3)).toBe(33);
  });
});

describe('nearestWheelValue', () => {
  it('snaps a value off the grid to the nearest row, and keeps one on it', () => {
    const rows = wheelNumbers(30, 40, 0.5);
    expect(nearestWheelValue(rows, 72)).toBe(40);
    expect(nearestWheelValue(rows, 31.3)).toBe(31.5);
    expect(nearestWheelValue(rows, 35)).toBe(35);
    expect(nearestWheelValue([], 7)).toBe(7);
  });
});
