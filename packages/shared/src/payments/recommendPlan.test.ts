import { describe, expect, it } from 'vitest';
import { recommendPlan } from './recommendPlan';

describe('recommendPlan', () => {
  it('suggests Pro when the food questions were answered, with the reasons', () => {
    expect(recommendPlan({ goalType: 'bulk', daysPerWeek: 4, diet: 'omnivore' })).toEqual({ tier: 'pro', reasons: { goal: 'bulk', daysPerWeek: 4, wantsMeals: true, wantsChat: false } });
    expect(recommendPlan({ mealsPerDay: 4 }).tier).toBe('pro');
  });
  it('suggests Basic for workouts only', () => {
    expect(recommendPlan({ goalType: 'recomp', daysPerWeek: 3 }).tier).toBe('basic');
  });
  it('suggests Elite for someone who wants to chat', () => {
    expect(recommendPlan({ goalType: 'cut', diet: 'vegan', wantsChat: true }).tier).toBe('elite');
  });
  it('falls back to Pro with no answers, and ignores bad values', () => {
    for (const v of [undefined, null, {}, { goalType: 'huge', daysPerWeek: -1 }]) {
      expect(recommendPlan(v as never)).toEqual({ tier: 'pro', reasons: { goal: null, daysPerWeek: null, wantsMeals: false, wantsChat: false } });
    }
  });
});
