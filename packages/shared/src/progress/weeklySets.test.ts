import { describe, expect, it } from 'vitest';
import { WEEKLY_SETS_GUIDE, weeklySetsStatus } from './weeklySets';

describe('weeklySetsStatus', () => {
  it('bands the exact boundaries', () => {
    expect(weeklySetsStatus(0)).toBe('none');
    expect(weeklySetsStatus(1)).toBe('below');
    expect(weeklySetsStatus(9)).toBe('below');
    expect(weeklySetsStatus(10)).toBe('in_range');
    expect(weeklySetsStatus(20)).toBe('in_range');
    expect(weeklySetsStatus(21)).toBe('above');
  });
  it('treats negative as zero', () => {
    expect(weeklySetsStatus(-3)).toBe('none');
  });
  it('rounds fractions down', () => {
    expect(weeklySetsStatus(9.9)).toBe('below');
    expect(weeklySetsStatus(20.9)).toBe('in_range');
    expect(weeklySetsStatus(21.5)).toBe('above');
  });
  it('exposes the guideline as the 10-20 band', () => {
    expect(WEEKLY_SETS_GUIDE).toEqual({ min: 10, max: 20 });
  });
});
