import { describe, expect, it } from 'vitest';
import { TAB_BAR_INSET, fabKind, nextBarVisible } from './tabBarLogic';

describe('fabKind', () => {
  it('resumes an open workout, starts today\'s, or logs weight on a rest day', () => {
    expect(fabKind(true, true)).toBe('resume');
    expect(fabKind(false, true)).toBe('resume');
    expect(fabKind(true, false)).toBe('start');
    expect(fabKind(false, false)).toBe('weight');
  });
});

describe('nextBarVisible', () => {
  it('hides when scrolling down past the top and returns when scrolling up', () => {
    expect(nextBarVisible(100, 160, true)).toBe(false);
    expect(nextBarVisible(160, 120, false)).toBe(true);
  });
  it('stays visible near the top', () => {
    expect(nextBarVisible(0, 60, true)).toBe(true);
    expect(nextBarVisible(0, 40, false)).toBe(true);
  });
  it('ignores small jitter', () => {
    expect(nextBarVisible(200, 204, false)).toBe(false);
    expect(nextBarVisible(200, 196, true)).toBe(true);
  });
  it('leaves room under the bar for content', () => {
    expect(TAB_BAR_INSET).toBeGreaterThanOrEqual(96);
  });
});
