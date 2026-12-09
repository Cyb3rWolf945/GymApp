import { describe, expect, it } from 'vitest';
import { TAB_BAR_HEIGHT, TAB_BAR_INSET, fabKind, tabBadge } from './tabBarLogic';

describe('fabKind', () => {
  it('resumes an open workout, starts today\'s, or logs weight on a rest day', () => {
    expect(fabKind(true, true)).toBe('resume');
    expect(fabKind(false, true)).toBe('resume');
    expect(fabKind(true, false)).toBe('start');
    expect(fabKind(false, false)).toBe('weight');
  });
});

describe('tab bar size', () => {
  it('is the iOS bar height, and leaves room under it for the content and the round action', () => {
    expect(TAB_BAR_HEIGHT).toBe(49);
    expect(TAB_BAR_INSET).toBeGreaterThanOrEqual(TAB_BAR_HEIGHT + 56);
  });
});

describe('tabBadge', () => {
  it('shows nothing for no badge or a zero count', () => {
    for (const v of [undefined, null, false, 0, '0']) expect(tabBadge(v), String(v)).toBeNull();
  });
  it('a plain badge is a dot', () => {
    expect(tabBadge(true)).toEqual({ text: '' });
    expect(tabBadge('')).toEqual({ text: '' });
  });
  it('a count shows its number, and 99+ beyond 99', () => {
    expect(tabBadge(3)).toEqual({ text: '3' });
    expect(tabBadge(99)).toEqual({ text: '99' });
    expect(tabBadge(120)).toEqual({ text: '99+' });
    expect(tabBadge('12')).toEqual({ text: '12' });
    expect(tabBadge('1234')).toEqual({ text: '99+' });
  });
});
