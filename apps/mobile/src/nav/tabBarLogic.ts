// Pure helpers behind the floating tab bar, unit-tested without a renderer.

/** Room the scrolling content leaves under the floating bar: the bar, its gap to the edge and a little air. */
export const TAB_BAR_INSET = 104;

export type FabKind = 'resume' | 'start' | 'weight';

/** The round action next to the bar: resume a workout in progress, start today's, or log weight when none is planned. */
export function fabKind(hasWorkoutToday: boolean, sessionOpen: boolean): FabKind {
  if (sessionOpen) return 'resume';
  return hasWorkoutToday ? 'start' : 'weight';
}

const HIDE_AFTER = 80; // px from the top before the bar may hide
const STEP = 12; // px of movement that counts as a direction (ignores jitter)

/** Whether the bar shows after a scroll: down hides it (once past the top), up or the top brings it back. */
export function nextBarVisible(prevY: number, y: number, visible: boolean): boolean {
  if (y <= HIDE_AFTER) return true;
  if (y > prevY + STEP) return false;
  if (y < prevY - STEP) return true;
  return visible;
}
