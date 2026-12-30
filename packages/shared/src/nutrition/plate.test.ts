import { describe, expect, it } from 'vitest';
import { dishOf, plateShapes, resizePlate } from './plate.ts';
import { toConfirmItems } from './photoConfirm.ts';

describe('dishOf', () => {
  it('reads the name first', () => {
    expect(dishOf('Greek yogurt bowl', 'lunch')).toBe('oats');
    expect(dishOf('Salmon and potatoes', 'lunch')).toBe('salmon');
    expect(dishOf('Banana and peanut butter', 'lunch')).toBe('snack');
    expect(dishOf('Chicken rice', 'breakfast')).toBe('bowl');
  });
  it('falls back to the meal', () => {
    expect([dishOf('Something', 'breakfast'), dishOf('Something', 'dinner'), dishOf('Something', 'snack'), dishOf('Something')]).toEqual(['oats', 'salmon', 'snack', 'bowl']);
  });
});

describe('plateShapes', () => {
  it('draws each dish, the same every time', () => {
    for (const dish of ['bowl', 'oats', 'salmon', 'snack'] as const) {
      expect(plateShapes(dish).length).toBeGreaterThan(10);
      expect(plateShapes(dish)).toEqual(plateShapes(dish));
    }
  });
});

describe('resizePlate', () => {
  const items = toConfirmItems([{ name: 'rice', grams: 180, confidence: 'high', match: null }]);
  it('scales every food and comes back', () => {
    const large = resizePlate(items, 'regular', 'large');
    expect(large[0]!.grams).toBe(252);
    expect(resizePlate(large, 'large', 'regular')[0]!.grams).toBe(180);
  });
});
