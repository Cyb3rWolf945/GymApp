import { describe, expect, it } from 'vitest';
import { EDGE_SWIPE, LARGE_TITLE_COLLAPSE_AT, edgeSwipeBack, titleCollapsed } from './iosNavLogic';

describe('titleCollapsed', () => {
  it('shows the large title at the top and while it is still on screen', () => {
    expect(titleCollapsed(0, false)).toBe(false);
    expect(titleCollapsed(-30, false)).toBe(false); // overscroll
    expect(titleCollapsed(LARGE_TITLE_COLLAPSE_AT - 1, false)).toBe(false);
  });
  it('collapses into the bar once the large title has scrolled away', () => {
    expect(titleCollapsed(LARGE_TITLE_COLLAPSE_AT, false)).toBe(true);
    expect(titleCollapsed(400, true)).toBe(true);
  });
  it('has a little hysteresis: it stays collapsed just above the threshold, and returns clearly above the top', () => {
    expect(titleCollapsed(LARGE_TITLE_COLLAPSE_AT - 4, true)).toBe(true);
    expect(titleCollapsed(LARGE_TITLE_COLLAPSE_AT - 20, true)).toBe(false);
    expect(titleCollapsed(0, true)).toBe(false);
  });
});

describe('edgeSwipeBack', () => {
  it('goes back for a long, mostly horizontal swipe from the left edge', () => {
    expect(edgeSwipeBack(4, 120, 10)).toBe(true);
    expect(edgeSwipeBack(EDGE_SWIPE.edge, EDGE_SWIPE.distance, 0)).toBe(true);
  });
  it('ignores swipes that do not start at the edge', () => {
    expect(edgeSwipeBack(EDGE_SWIPE.edge + 1, 200, 0)).toBe(false);
    expect(edgeSwipeBack(150, 200, 0)).toBe(false);
  });
  it('ignores short swipes and swipes to the left', () => {
    expect(edgeSwipeBack(4, EDGE_SWIPE.distance - 1, 0)).toBe(false);
    expect(edgeSwipeBack(4, -120, 0)).toBe(false);
  });
  it('ignores mostly vertical movement (scrolling never goes back)', () => {
    expect(edgeSwipeBack(4, 100, 90)).toBe(false);
    expect(edgeSwipeBack(4, 100, -80)).toBe(false);
  });
  it('ignores a start that is not a number', () => {
    expect(edgeSwipeBack(Number.NaN, 200, 0)).toBe(false);
    expect(edgeSwipeBack(-1, 200, 0)).toBe(false);
  });
});
