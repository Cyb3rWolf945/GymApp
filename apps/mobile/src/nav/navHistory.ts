// Pure rules behind the "‹ Previous title" back label and the pop transition, unit-tested without a renderer.
// The router only tells us the current path, so we keep the trail of paths seen: a path equal to the one before the top
// is a "pop" (going back), anything else is a "push" (going on).

export type NavDirection = 'push' | 'pop' | 'none';
export interface NavTrail {
  paths: string[];
  /** How the last path in `paths` was reached. */
  direction: NavDirection;
}

const MAX_TRAIL = 50;
const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

export const emptyTrail = (): NavTrail => ({ paths: [], direction: 'none' });

/** Records that `path` is now showing. Seeing the same path again changes nothing (safe to call on every render). */
export function observePath(trail: NavTrail, path: string): NavTrail {
  const next = clean(path);
  const { paths } = trail;
  if (paths[paths.length - 1] === next) return trail;
  if (paths.length >= 2 && paths[paths.length - 2] === next) return { paths: paths.slice(0, -1), direction: 'pop' };
  return { paths: [...paths, next].slice(-MAX_TRAIL), direction: paths.length ? 'push' : 'none' };
}

/** The screen the back button returns to, if we saw one. */
export const previousPath = (trail: NavTrail): string | null => (trail.paths.length >= 2 ? trail.paths[trail.paths.length - 2] : null);

/** iOS shows the previous title as the back label while it fits, and plain "Back" when it is long or unknown. */
export const BACK_LABEL_MAX = 14;
export function backLabel(title: string | null | undefined, fallback: string): string {
  const text = title?.trim();
  return text && text.length <= BACK_LABEL_MAX ? text : fallback;
}
