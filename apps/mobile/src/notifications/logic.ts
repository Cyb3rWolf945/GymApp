// Pure helpers for the notification inbox: kind → tile/mood visuals, day grouping and time formatting.
import { type NotificationKind, MAX_PUSHES_PER_DAY, DEFAULT_QUIET_START, DEFAULT_QUIET_END } from '@gymapp/shared';
import type { Palette } from '../theme/tokens';
import type { MascotMood } from '../ui/mascotLogic';

/** A row of `public.notifications` as the inbox needs it. */
export interface InboxNotification {
  id: string;
  kind: string;
  title: string;
  detail: string;
  actionLabel: string | null;
  actionRoute: string | null;
  readAt: string | null;
  createdAt: string;
}

/** The soft tile colour a kind sits on, keyed by a palette token so light and dark both work. */
export type NotificationTint = 'violetTint' | 'coralTint' | 'sunTint' | 'skyTint' | 'tealTint';

export interface NotificationVisual {
  tint: NotificationTint;
  mood: MascotMood;
}

const VISUALS: Record<NotificationKind, NotificationVisual> = {
  workout: { tint: 'violetTint', mood: 'happy' },
  missed: { tint: 'coralTint', mood: 'sad' },
  record: { tint: 'sunTint', mood: 'cheer' },
  rest: { tint: 'skyTint', mood: 'sleep' },
  meal: { tint: 'tealTint', mood: 'happy' },
};

const FALLBACK: NotificationVisual = { tint: 'violetTint', mood: 'happy' };

/** Maps a notification kind to its tile tint and mascot mood. Unknown kinds fall back to the workout look. */
export function notificationVisual(kind: string): NotificationVisual {
  return (VISUALS as Record<string, NotificationVisual>)[kind] ?? FALLBACK;
}

/** Resolves the tint token from the visual against the active palette. */
export function notificationTileColor(tint: NotificationTint, colors: Palette): string {
  return colors[tint];
}

export interface NotificationGroup {
  key: 'today' | 'earlier';
  items: InboxNotification[];
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** True when `iso` falls on the same local calendar day as `now`. */
export function isSameLocalDay(iso: string, now: Date): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return startOfDay(d) === startOfDay(now);
}

/**
 * Splits notifications into Today and Earlier by local calendar date.
 * Items keep their incoming order; empty groups are omitted.
 */
export function groupNotificationsByDay(items: readonly InboxNotification[], now: Date): NotificationGroup[] {
  const today: InboxNotification[] = [];
  const earlier: InboxNotification[] = [];
  for (const item of items) {
    if (isSameLocalDay(item.createdAt, now)) today.push(item);
    else earlier.push(item);
  }
  const groups: NotificationGroup[] = [];
  if (today.length > 0) groups.push({ key: 'today', items: today });
  if (earlier.length > 0) groups.push({ key: 'earlier', items: earlier });
  return groups;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function clock(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Formats an ISO timestamp for a notification row.
 * Today → `HH:MM`; earlier this week → `Tue HH:MM`; older → `12 Mar`.
 */
export function formatNotificationTime(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days <= 0) return clock(d);
  if (days < 7) return `${WEEKDAYS[d.getDay()]} ${clock(d)}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function two(n: number): string {
  return String(n).padStart(2, '0');
}

/** e.g. "22:00 to 07:00", clamped to 0..23 and honouring the 24-hour clock. */
export function formatQuietHours(start: number | null | undefined, end: number | null | undefined): string {
  const s = typeof start === 'number' && start >= 0 && start <= 23 ? start : DEFAULT_QUIET_START;
  const e = typeof end === 'number' && end >= 0 && end <= 23 ? end : DEFAULT_QUIET_END;
  return `${two(s)}:00 to ${two(e)}:00`;
}

/** The full bottom-row sentence, with the default max-per-day from push rules. */
export function quietHoursNote(start: number | null | undefined, end: number | null | undefined): string {
  return `${formatQuietHours(start, end)}. Max ${MAX_PUSHES_PER_DAY} a day.`;
}

/** Hours 0-23 for the quiet-hours wheels, labelled 00:00 to 23:00. */
export const QUIET_HOUR_ITEMS: readonly { value: number; label: string }[] = Array.from({ length: 24 }, (_, h) => ({ value: h, label: `${two(h)}:00` }));

/**
 * A quiet window to save, or null when it can't be saved: both ends must be whole hours 0-23 and differ (start == end would
 * mean either "never quiet" or "always quiet", which the push rules can't tell apart).
 */
export function quietHoursToSave(start: number, end: number): { quiet_start: number; quiet_end: number } | null {
  const ok = (h: number) => Number.isInteger(h) && h >= 0 && h <= 23;
  if (!ok(start) || !ok(end) || start === end) return null;
  return { quiet_start: start, quiet_end: end };
}

