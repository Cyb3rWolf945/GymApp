import { createContext, useContext, useSyncExternalStore } from 'react';
import { nextBarVisible } from './tabBarLogic';

// Whether the floating bar shows. Screens report their scroll offset; the bar listens.
let visible = true;
let lastY = 0;
const listeners = new Set<() => void>();

export function reportScroll(y: number): void {
  const next = nextBarVisible(lastY, y, visible);
  lastY = y;
  if (next === visible) return;
  visible = next;
  listeners.forEach((l) => l());
}

export const showTabBar = (): void => {
  lastY = 0;
  if (!visible) {
    visible = true;
    listeners.forEach((l) => l());
  }
};

export function useTabBarVisible(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => visible,
    () => true,
  );
}

/** How much room the floating bar takes under a screen's content (0 outside the phone tabs). */
export const TabBarInsetContext = createContext(0);
export const useTabBarInset = (): number => useContext(TabBarInsetContext);
