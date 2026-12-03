// The first-visit tour of each main page: which pages have one, and the seen state kept per user (profiles.onboarding_tips_seen).

export const TOUR_PAGES = [
  'today',
  'plan',
  'nutrition',
  'progress',
  'settings',
  'workout',
  'shopping',
] as const;
export type TourPage = (typeof TOUR_PAGES)[number];
export type TipsSeen = Partial<Record<TourPage, true>>;

/** What the database holds, as a clean map. `null` when it is not an object (unknown: no tour is shown, rather than a tour on every page). */
export function parseTipsSeen(raw: unknown): TipsSeen | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const out: TipsSeen = {};
  for (const page of TOUR_PAGES)
    if ((raw as Record<string, unknown>)[page] === true) out[page] = true;
  return out;
}

/** The tour shows when the state is known and this page is not in it. */
export const shouldShowTour = (page: TourPage, seen: TipsSeen | null): boolean =>
  seen !== null && seen[page] !== true;

export const withSeen = (seen: TipsSeen | null, page: TourPage): TipsSeen => ({
  ...(seen ?? {}),
  [page]: true,
});

/** Steps are 0-based; the buttons never go outside the range. */
export const clampStep = (step: number, count: number): number =>
  Math.max(0, Math.min(count - 1, Math.round(step)));
export const isLastStep = (step: number, count: number): boolean => step >= count - 1;
