import { describe, expect, it } from 'vitest';
import { macrosForPortion } from './portion';

const per100 = { kcal: 520, proteinG: 12.5, carbsG: 60, fatG: 25.4 };

describe('macrosForPortion', () => {
  it('scales 100 g to itself', () => {
    expect(macrosForPortion(per100, 100)).toEqual({ kcal: 520, proteinG: 12.5, carbsG: 60, fatG: 25.4 });
  });
  it('returns all zeros for 0 g', () => {
    expect(macrosForPortion(per100, 0)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
  it('scales 250 g (2.5x)', () => {
    expect(macrosForPortion(per100, 250)).toEqual({ kcal: 1300, proteinG: 31.3, carbsG: 150, fatG: 63.5 });
  });
  it('rounds kcal to integers and grams to 1 decimal for 33.3 g', () => {
    const r = macrosForPortion(per100, 33.3);
    expect(r.kcal).toBe(173); // 520 * 0.333 = 173.16 -> 173
    expect(r.proteinG).toBe(4.2); // 12.5 * 0.333 = 4.1625 -> 4.2
    expect(r.carbsG).toBe(20); // 60 * 0.333 = 19.98 -> 20.0 -> 20
    expect(r.fatG).toBe(8.5); // 25.4 * 0.333 = 8.4582 -> 8.5
  });
  it('treats negative and non-finite as zero', () => {
    expect(macrosForPortion(per100, -5)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
    expect(macrosForPortion(per100, NaN)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
    expect(macrosForPortion(per100, Infinity)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
});
