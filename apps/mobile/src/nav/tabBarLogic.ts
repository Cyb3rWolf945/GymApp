// Pure helpers behind the tab bar, unit-tested without a renderer.

/** The height of the bar itself, without the home-indicator inset (iOS: 49). */
export const TAB_BAR_HEIGHT = 49;

/** Room the scrolling content leaves under the bar: the bar, the round action above it and a little air. */
export const TAB_BAR_INSET = TAB_BAR_HEIGHT + 56 + 24;

export type FabKind = 'resume' | 'start' | 'weight';

/** The round action above the bar: resume a workout in progress, start today's, or log weight when none is planned. */
export function fabKind(hasWorkoutToday: boolean, sessionOpen: boolean): FabKind {
  if (sessionOpen) return 'resume';
  return hasWorkoutToday ? 'start' : 'weight';
}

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
