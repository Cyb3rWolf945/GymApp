import { describe, expect, it } from 'vitest';
import { LOG_BUTTON_SIZE, TAB_BAR_HEIGHT, TAB_BAR_INSET, tabBadge, tabSlots } from './tabBarLogic';

describe('tab bar', () => {
  it('shows Today, Train, Log, Food, Progress, and leaves Settings out', () => {
    expect(tabSlots(['index', 'plan', 'nutrition', 'progress', 'settings'])).toEqual(['index', 'plan', null, 'nutrition', 'progress']);
  });
  it('has a 62 px Log button, and leaves room under the bar for the content and the part of the button above it', () => {
    expect(LOG_BUTTON_SIZE).toBe(62);
    expect(TAB_BAR_INSET).toBeGreaterThanOrEqual(TAB_BAR_HEIGHT + 30);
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
