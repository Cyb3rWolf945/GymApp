import { describe, expect, it } from 'vitest';
import { PLACES, placeAnswers, placeOf } from './place';

describe('where you train', () => {
  it('stores each place in the existing fields and reads it back', () => {
    for (const p of PLACES) {
      const a = placeAnswers(p, ['dumbbells']);
      expect(placeOf(a.location, a.equipment)).toBe(p);
    }
  });
  it('at home keeps the ticked home items and drops gym tiers', () => {
    expect(placeAnswers('home', ['full_gym', 'bands', 'bodyweight'])).toEqual({ location: 'home', equipment: ['bands'] });
    expect(placeAnswers('home', undefined).equipment).toEqual([]);
  });
  it('is nothing until somewhere is picked, and reads older answers sensibly', () => {
    expect(placeOf(undefined, undefined)).toBeNull();
    expect(placeOf('outdoors', ['bodyweight'])).toBe('none');
    expect(placeOf('gym', ['dumbbells'])).toBe('home');
  });
});
