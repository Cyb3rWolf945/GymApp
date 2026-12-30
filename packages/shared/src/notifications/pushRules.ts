import type { ReminderDecision } from './reminders.ts';

// Push rules (docs/DESIGN.md §5.13): at most 3 a day, never in quiet hours (default 22:00 to 07:00), always in the
// coach's voice with no guilt, and never weight or body data on a lock screen. Pure, so the Edge Function stays thin.

/** Most pushes a person gets in one local day. */
export const MAX_PUSHES_PER_DAY = 3;
/** Quiet hours by default: 22:00 to 07:00, the phone's local time. */
export const DEFAULT_QUIET_START = 22;
export const DEFAULT_QUIET_END = 7;

export type NotificationKind = 'workout' | 'missed' | 'record' | 'rest' | 'meal';
export const NOTIFICATION_KINDS: readonly NotificationKind[] = ['workout', 'missed', 'record', 'rest', 'meal'];

/** True when `hour` (0-23, local) is inside the quiet window. The window wraps past midnight when start > end. */
export function inQuietHours(hour: number, quietStart = DEFAULT_QUIET_START, quietEnd = DEFAULT_QUIET_END): boolean {
  const h = ((Math.trunc(hour) % 24) + 24) % 24;
  const start = ((Math.trunc(quietStart) % 24) + 24) % 24;
  const end = ((Math.trunc(quietEnd) % 24) + 24) % 24;
  if (start === end) return false; // no window at all
  return start > end ? h >= start || h < end : h >= start && h < end;
}

/**
 * Whether a push may go out: not in quiet hours, fewer than 3 already sent today (local day) and today's reminder is due.
 * `sentToday` counts the pushes already sent on the user's local date.
 */
export function decidePush(args: {
  hour: number;
  sentToday: number;
  quietStart?: number;
  quietEnd?: number;
  decision: ReminderDecision;
}): ReminderDecision {
  if (!args.decision.send) return args.decision;
  if (inQuietHours(args.hour, args.quietStart, args.quietEnd)) return { send: false, reason: 'quiet_hours' };
  if (args.sentToday >= MAX_PUSHES_PER_DAY) return { send: false, reason: 'daily_limit' };
  return args.decision;
}

// ---- No weight or body data in a push (§5.13, §6) ----

/** Reads like a body measurement or another health field. "Bench 45 kg" is a workout fact and passes. */
export const BODY_DATA_PATTERN =
  /(body ?weight|body ?fat|\bbmi\b|\bwaist\b|\bhips?\b *[0-9]|chest measurement|\bi (now )?weigh|\bweigh(ed|ing|t)? (in|is|was|now)\b|\bweight[- ]?(loss|gain)\b|(lost|gained|dropped|down|up) [0-9]+([.,][0-9]+)? ?(kg|kgs|kilos|lb|lbs|pounds)\b|blood pressure|resting heart|cholesterol|pregnan)/i;

/** True when the text mentions weight, body measurements or other health fields. */
export const hasBodyData = (text: string): boolean => BODY_DATA_PATTERN.test(text ?? '');

/** Throws when a push body carries health data: a last line of defence before Expo sees it. */
export function assertNoBodyData(text: string): string {
  if (hasBodyData(text)) throw new Error('Push body must not contain weight or body data.');
  return text;
}

/** Clean text for a lock screen: single spaces, trimmed, and refused if it carries body data. */
export function sanitizePushBody(text: string): string {
  return assertNoBodyData((text ?? '').replace(/\s+/g, ' ').trim());
}

/** A notification row as the inbox stores it (docs/DESIGN.md §5.12). */
export interface InboxRow {
  kind: NotificationKind;
  title: string;
  detail: string;
  action_label: string;
  action_route: string;
}

/** The inbox row that goes with a reminder: same title, detail and action as the push, without body data. */
export function reminderNotification(message: string, kind: NotificationKind = 'workout'): InboxRow {
  return {
    kind,
    title: 'Time to train',
    detail: sanitizePushBody(message),
    action_label: 'Start',
    action_route: '/(app)/workout',
  };
}
