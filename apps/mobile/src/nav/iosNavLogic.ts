// Pure rules behind the iOS-style navigation (large titles, swipe back), unit-tested without a renderer.

/** Scrolled this far (px), the large title has left the screen and a small centred title takes over in the bar. */
export const LARGE_TITLE_COLLAPSE_AT = 56;
/** A little hysteresis so the title does not flicker around the threshold. */
const HYSTERESIS = 8;

/** Whether the bar shows the small title: past the threshold going down, back to the large title once clearly above it. */
export function titleCollapsed(y: number, wasCollapsed: boolean): boolean {
  if (!(y > 0)) return false;
  return wasCollapsed ? y >= LARGE_TITLE_COLLAPSE_AT - HYSTERESIS : y >= LARGE_TITLE_COLLAPSE_AT;
}

/** Swipe from the left edge to go back: where it may start (px), how far it must travel, and how horizontal it must be. */
export const EDGE_SWIPE = { edge: 20, distance: 72, slope: 1.5 } as const;

/**
 * Whether a touch that started at `startX` and moved by (`dx`, `dy`) is a "swipe from the left edge to go back": it began at the
 * edge, went to the right far enough, and was clearly more horizontal than vertical (so scrolling never goes back).
 */
export function edgeSwipeBack(startX: number, dx: number, dy: number): boolean {
  return startX >= 0 && startX <= EDGE_SWIPE.edge && dx >= EDGE_SWIPE.distance && Math.abs(dx) > EDGE_SWIPE.slope * Math.abs(dy);
}
