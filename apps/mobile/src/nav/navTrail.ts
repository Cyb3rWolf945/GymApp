import { useEffect, useState } from 'react';
import { usePathname } from 'expo-router';
import { type NavDirection, type NavTrail, backLabel, emptyTrail, observePath, previousPath } from './navHistory';

// A small module-level store (the trail of screens seen and the small titles they showed), shared by the screen
// header (back label) and the screen transition (push or pop).
let trail: NavTrail = emptyTrail();
const titles = new Map<string, string>();
const listeners = new Set<() => void>();

/** Commit a path to the shared trail. It is called from an effect, so notifying subscribers cannot update another component during render. */
export function observe(path: string): NavTrail {
  const next = observePath(trail, path);
  if (next !== trail) {
    trail = next;
    listeners.forEach((l) => l());
  }
  return trail;
}

/** Read the trail as if `path` were current, without changing it. Safe to call during render. */
function readTrail(path: string): NavTrail {
  return observePath(trail, path);
}

/** Commit the current path after the screen has rendered, and return the trail the screen should use right now. */
function useObservedPath(path: string): NavTrail {
  useEffect(() => {
    observe(path);
  }, [path]);
  return readTrail(path);
}

export function rememberTitle(path: string, title: string | null): void {
  const key = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (title) titles.set(key, title);
}

/** How the current screen was reached (push, pop, or none for the first one). */
export function useNavDirection(): NavDirection {
  return useObservedPath(usePathname()).direction;
}

/** The back label for the current screen: the previous screen's title when it is short, else `fallback`. Re-renders when titles arrive. */
export function useBackLabel(fallback: string): string {
  const current = useObservedPath(usePathname());
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const prev = previousPath(current);
  return backLabel(prev ? titles.get(prev) : null, fallback);
}

/** Test helper. */
export function resetNavTrail(): void {
  trail = emptyTrail();
  titles.clear();
}
