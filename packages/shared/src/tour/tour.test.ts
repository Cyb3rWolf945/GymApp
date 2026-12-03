import { describe, expect, it } from 'vitest';
import {
  TOUR_PAGES,
  clampStep,
  isLastStep,
  parseTipsSeen,
  shouldShowTour,
  withSeen,
} from './index.ts';

describe('tour seen state', () => {
  it('has a tour for each of the seven main pages', () => {
    expect([...TOUR_PAGES]).toEqual([
      'today',
      'plan',
      'nutrition',
      'progress',
      'settings',
      'workout',
      'shopping',
    ]);
  });
  it('reads the database value and drops anything unknown', () => {
    expect(parseTipsSeen({ today: true, plan: false, bogus: true, nutrition: 'yes' })).toEqual({
      today: true,
    });
    expect(parseTipsSeen({})).toEqual({});
    expect(parseTipsSeen(null)).toBeNull();
    expect(parseTipsSeen(undefined)).toBeNull();
    expect(parseTipsSeen([true])).toBeNull();
    expect(parseTipsSeen('today')).toBeNull();
  });
  it('shows a tour only when the state is known and the page is not seen', () => {
    expect(shouldShowTour('today', {})).toBe(true);
    expect(shouldShowTour('today', { today: true })).toBe(false);
    expect(shouldShowTour('plan', { today: true })).toBe(true);
    expect(shouldShowTour('today', null)).toBe(false);
  });
  it('marks a page seen without losing the others', () => {
    expect(withSeen({ today: true }, 'plan')).toEqual({ today: true, plan: true });
    expect(withSeen(null, 'shopping')).toEqual({ shopping: true });
  });
  it('keeps the step inside the range', () => {
    expect(clampStep(-1, 3)).toBe(0);
    expect(clampStep(5, 3)).toBe(2);
    expect(clampStep(1.4, 3)).toBe(1);
    expect(isLastStep(2, 3)).toBe(true);
    expect(isLastStep(1, 3)).toBe(false);
  });
});
