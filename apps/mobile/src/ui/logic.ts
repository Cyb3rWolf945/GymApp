// Pure helpers behind the components, so they can be unit-tested without a renderer.
import type { MascotKind } from '@gymapp/shared';

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Snap a value to the nearest step inside [min, max]. */
export function snapToStep(value: number, min: number, max: number, step: number): number {
  if (!(step > 0) || !(max > min)) return min;
  const snapped = min + Math.round((value - min) / step) * step;
  return clamp(Number(snapped.toFixed(6)), min, max);
}

/** Pointer x inside the track → slider value. */
export function valueFromPosition(x: number, trackWidth: number, min: number, max: number, step: number): number {
  if (trackWidth <= 0) return min;
  return snapToStep(min + (clamp(x, 0, trackWidth) / trackWidth) * (max - min), min, max, step);
}

/** Slider value → 0..1 fraction of the track. */
export function fractionOf(value: number, min: number, max: number): number {
  return max > min ? clamp((value - min) / (max - min), 0, 1) : 0;
}

/** Onboarding progress: step is 1-based. */
export function progressFraction(step: number, total: number): number {
  return total > 0 ? clamp(step / total, 0, 1) : 0;
}

/** The six looks of a toast (docs/DESIGN.md §4). `info` and `warning` are older names that map onto them. */
export const TOAST_KINDS = ['success', 'record', 'coach', 'missed', 'offline', 'error'] as const;
export type ToastKind = (typeof TOAST_KINDS)[number];
export type ToastTone = ToastKind | 'info' | 'warning';
export const toastKind = (tone: ToastTone): ToastKind => (tone === 'info' ? 'success' : tone === 'warning' ? 'missed' : tone);
export interface ToastItem {
  id: number;
  /** The title: one short line. */
  message: string;
  tone: ToastTone;
  /** An optional line under the title. */
  detail?: string;
  /** A button on the toast ("Undo"). */
  action?: { label: string; onPress: () => void };
  /** The coach on a `coach` toast (Kett when not given). */
  mascot?: MascotKind;
  /** An Ionicons name instead of the kind's own icon (a water drop). */
  icon?: string;
}
/** One toast at a time: a new one replaces the old. */
export const MAX_TOASTS = 1;
export const TOAST_MS = 4000;

/** How long a toast stays: 4 s, and an error stays until it is tapped (`null`). */
export const toastLifetime = (tone: ToastTone): number | null => (tone === 'error' ? null : TOAST_MS);

/** Phones and narrow windows show toasts at the top; from 600 px wide they sit at the bottom right. */
export const toastPlacement = (width: number): 'top' | 'bottom-right' => (width < 600 ? 'top' : 'bottom-right');

/** Time left on a toast that was paused (hover, focus, a drag): what it had minus what ran, never below 0. */
export const remainingAfterPause = (remaining: number, startedAt: number, now: number): number => Math.max(0, remaining - Math.max(0, now - startedAt));

/** A sideways drag closes the toast when it went far enough, or was a quick flick. */
export const swipeDismisses = (dx: number, vx: number): boolean => Math.abs(dx) >= 80 || Math.abs(vx) >= 0.8;

/** Newest last; keeps at most MAX_TOASTS. */
export function pushToast(list: ToastItem[], item: ToastItem): ToastItem[] {
  return [...list, item].slice(-MAX_TOASTS);
}
export const dismissToast = (list: ToastItem[], id: number): ToastItem[] => list.filter((t) => t.id !== id);

/** What a data screen should show: still loading, failed, loaded with nothing in it, or loaded. Error wins over everything. */
export type LoadState = 'loading' | 'error' | 'empty' | 'ready';

/**
 * `loaded` is false until the first response; `failed` is true when the request failed; `count` is how many things came
 * back. A failed refresh over data already on screen keeps the data (`hadData`), so a flaky connection doesn't wipe it.
 */
export function selectLoadState({ loaded, failed, count, hadData = false }: { loaded: boolean; failed: boolean; count: number; hadData?: boolean }): LoadState {
  if (failed && !hadData) return 'error';
  if (!loaded) return 'loading';
  return count === 0 ? 'empty' : 'ready';
}

export type SheetSnap = 'half' | 'full';

/** Heights of a phone sheet: about half the window, and almost all of it. */
export const sheetHeights = (windowHeight: number): { half: number; full: number } => ({ half: Math.round(windowHeight * 0.55), full: Math.round(windowHeight * 0.9) });

/** The other height: what the handle button does. */
export const toggleSnap = (snap: SheetSnap): SheetSnap => (snap === 'half' ? 'full' : 'half');

/**
 * Where a drag of the handle leaves the sheet: `dy` is how far down it went (negative = up), `vy` its speed (px/ms, down is
 * positive). Far enough or fast enough up opens it fully; down goes to the lower height, and past the lowest one closes it.
 */
export function settleSheet(current: SheetSnap, dy: number, vy: number): SheetSnap | 'close' {
  if (dy <= -60 || vy <= -0.8) return 'full';
  if (dy >= 60 || vy >= 0.8) return current === 'full' ? 'half' : 'close';
  return current;
}

/** Esc closes a sheet, except one that must be answered (no tapping outside): that one has its own way out, if any. */
export const escapeClosesSheet = (key: string, canClose: boolean): boolean => key === 'Escape' && canClose;
