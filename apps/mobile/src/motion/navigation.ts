// One shared transition config for every navigator and screen, so the whole app moves the same way. Pure data and
// rules (no React), so they are unit-tested without a renderer.
import { motion } from '../theme/tokens';

export type TransitionKind = 'tab' | 'push' | 'sheet' | 'none';

/** Tabs cross-fade (`FocusFade`), landing and the plan-building screens have their own entrance, the rest push. */
const TAB_PATHS = new Set(['/', '/index', '/plan', '/nutrition', '/progress', '/settings']);
const OWN_ENTRANCE = new Set(['/landing', '/generating', '/onboarding/generating']);
/** Detail screens that rise like a sheet from the card that opened them. */
const SHEET_PATHS = [/^\/recipe\/[^/]+$/, /^\/exercise\/[^/]+$/, /^\/history\/[^/]+$/, /^\/quick-log$/];

export function transitionFor(pathname: string): TransitionKind {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (TAB_PATHS.has(path)) return 'tab';
  if (OWN_ENTRANCE.has(path) || /^\/onboarding(\/|$)/.test(path)) return 'none'; // quiz steps animate themselves
  if (SHEET_PATHS.some((r) => r.test(path))) return 'sheet';
  return 'push';
}

/** How long a screen takes to arrive (ms). Reduced motion: a short fade. */
export const transitionDuration = (reduced: boolean): number => (reduced ? motion.duration.fast : motion.duration.base);

/** Where a screen starts from (px) before it settles at 0: a push slides in from the right (from the left when going back), a sheet rises, reduced motion only fades. */
export function transitionOffset(kind: TransitionKind, reduced: boolean, direction: 'push' | 'pop' | 'none' = 'push'): { x: number; y: number } {
  if (reduced || kind === 'none' || kind === 'tab') return { x: 0, y: 0 };
  if (kind === 'sheet') return { x: 0, y: direction === 'pop' ? 0 : motion.slide };
  // Going back brings the screen in from the left, like the iOS pop.
  return { x: direction === 'pop' ? -motion.slide : motion.slide, y: 0 };
}

export type StackAnimation = 'default' | 'fade' | 'slide_from_bottom' | 'none';

/**
 * The navigator animation for a kind of screen. On phones the native one (slide from the right, rise from the bottom);
 * on the web, and with reduced motion, a fade (the web also slides the content in itself, see `ScreenTransition`).
 */
export function stackAnimation(kind: 'push' | 'sheet' | 'fade', reduced: boolean, web: boolean): StackAnimation {
  if (reduced || web || kind === 'fade') return 'fade';
  return kind === 'sheet' ? 'slide_from_bottom' : 'default';
}

/** `screenOptions` for every stack: no header, the theme background (no flash), the shared animation and duration. */
export function stackScreenOptions(args: { reduced: boolean; web: boolean; background: string; kind?: 'push' | 'fade' | 'none' }) {
  const { reduced, web, background, kind = 'push' } = args;
  return {
    headerShown: false,
    animation: kind === 'none' ? ('none' as const) : stackAnimation(kind, reduced, web),
    animationDuration: reduced ? motion.duration.fast : motion.duration.base,
    contentStyle: { backgroundColor: background },
  };
}
