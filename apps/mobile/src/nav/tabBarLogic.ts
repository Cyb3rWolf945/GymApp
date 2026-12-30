// Pure helpers behind the tab bar, unit-tested without a renderer.

/** The height of the bar itself, without the home-indicator inset. */
export const TAB_BAR_HEIGHT = 56;
export const LOG_BUTTON_SIZE = 62;

/** Room the scrolling content leaves under the bar: the bar, what the Log button sticks out above it and a little air. */
export const TAB_BAR_INSET = TAB_BAR_HEIGHT + 30 + 24;

/** The tabs shown in the phone bar, in order; `null` is the Log button in the middle. Settings stays a route without a tab. */
export const BAR_TABS = ['index', 'plan', null, 'nutrition', 'progress'] as const;
export const tabSlots = (routes: readonly string[]): (string | null)[] => BAR_TABS.filter((n) => n === null || routes.includes(n));

/**
 * What a tab's badge shows: `null` for none, `{ text: '' }` for a plain dot (a `true` or empty badge), or the text for a count
 * (counts above 99 read "99+"). A zero count shows nothing.
 */
export function tabBadge(value: unknown): { text: string } | null {
  if (value === undefined || value === null || value === false || value === 0 || value === '0') return null;
  if (value === true || value === '') return { text: '' };
  if (typeof value === 'number') return { text: value > 99 ? '99+' : String(Math.floor(value)) };
  const text = String(value).trim();
  return { text: text.length > 3 ? '99+' : text };
}
