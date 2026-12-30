import { describe, expect, it } from 'vitest';
import { litres, startOfDay, sumWater, waterLeft, weightChange } from './logic';

describe('quick log', () => {
  it('writes litres without trailing zeros', () => {
    expect([0, 250, 1500, 1750, 3000].map(litres)).toEqual(['0', '0.25', '1.5', '1.75', '3']);
  });
  it('adds up the glasses and never says less than nothing is left', () => {
    expect(sumWater([{ ml: 250 }, { ml: 250 }])).toBe(500);
    expect(waterLeft(500)).toBe(2500);
    expect(waterLeft(4000)).toBe(0);
  });
  it('starts the day at local midnight', () => {
    expect(new Date(startOfDay(new Date(2026, 11, 29, 18, 30))).getHours()).toBe(0);
  });
  it('signs the change since the last weigh-in', () => {
    expect(weightChange(78.2, 78.4)).toBe('−0.2');
    expect(weightChange(79, 78.4)).toBe('+0.6');
    expect(weightChange(78.4, 78.4)).toBe('0');
    expect(weightChange(78.4, null)).toBeNull();
  });
});
