import { describe, expect, it } from 'vitest';
import { DEFAULT_QUIET_END, DEFAULT_QUIET_START } from '@gymapp/shared';
import {
  QUIET_HOUR_ITEMS,
  quietHoursToSave,
  formatNotificationTime,
  formatQuietHours,
  groupNotificationsByDay,
  isSameLocalDay,
  notificationVisual,
  quietHoursNote,
  type InboxNotification,
} from './logic';

const row = (over: Partial<InboxNotification>): InboxNotification => ({
  id: 'n1',
  kind: 'workout',
  title: 'Upper Push at 18:00',
  detail: '52 min.',
  actionLabel: 'Start',
  actionRoute: '/workout',
  readAt: null,
  createdAt: '2026-03-18T17:45:00Z',
  ...over,
});

describe('notificationVisual', () => {
  it('maps every kind to its tint and mood', () => {
    expect(notificationVisual('workout')).toEqual({ tint: 'violetTint', mood: 'happy' });
    expect(notificationVisual('missed')).toEqual({ tint: 'coralTint', mood: 'sad' });
    expect(notificationVisual('record')).toEqual({ tint: 'sunTint', mood: 'cheer' });
    expect(notificationVisual('rest')).toEqual({ tint: 'skyTint', mood: 'sleep' });
    expect(notificationVisual('meal')).toEqual({ tint: 'tealTint', mood: 'happy' });
  });

  it('falls back for unknown kinds', () => {
    expect(notificationVisual('mystery')).toEqual({ tint: 'violetTint', mood: 'happy' });
  });
});

describe('groupNotificationsByDay', () => {
  const now = new Date(2026, 2, 18, 20, 0, 0); // local 18 Mar 2026 20:00
  const todayIso = new Date(2026, 2, 18, 9, 12, 0).toISOString();
  const earlierIso = new Date(2026, 2, 15, 10, 0, 0).toISOString(); // Sun 15 Mar

  it('separates today from earlier by local date and preserves order', () => {
    const groups = groupNotificationsByDay([row({ id: 'a', createdAt: earlierIso }), row({ id: 'b', createdAt: todayIso })], now);
    expect(groups.map((g) => g.key)).toEqual(['today', 'earlier']);
    expect(groups[0].items.map((i) => i.id)).toEqual(['b']);
    expect(groups[1].items.map((i) => i.id)).toEqual(['a']);
  });

  it('omits empty groups', () => {
    expect(groupNotificationsByDay([row({ createdAt: todayIso })], now).map((g) => g.key)).toEqual(['today']);
    expect(groupNotificationsByDay([], now)).toEqual([]);
  });

  it('treats the boundary of local midnight correctly', () => {
    const justBefore = new Date(2026, 2, 17, 23, 59, 0).toISOString();
    const justAfter = new Date(2026, 2, 18, 0, 1, 0).toISOString();
    expect(isSameLocalDay(justBefore, now)).toBe(false);
    expect(isSameLocalDay(justAfter, now)).toBe(true);
  });
});

describe('formatNotificationTime', () => {
  const now = new Date(2026, 2, 18, 20, 0, 0);

  it('shows a clock for today', () => {
    const iso = new Date(2026, 2, 18, 9, 5, 0).toISOString();
    expect(formatNotificationTime(iso, now)).toBe('09:05');
  });

  it('shows weekday and clock earlier this week', () => {
    const iso = new Date(2026, 2, 16, 21, 0, 0).toISOString();
    expect(formatNotificationTime(iso, now)).toBe('Mon 21:00');
  });

  it('shows date for older rows and an empty string on bad input', () => {
    const iso = new Date(2026, 1, 1, 12, 0, 0).toISOString();
    expect(formatNotificationTime(iso, now)).toBe('1 Feb');
    expect(formatNotificationTime('not-a-date', now)).toBe('');
  });
});

describe('quiet hours formatting', () => {
  it('formats defaults', () => {
    expect(formatQuietHours(null, null)).toBe('22:00 to 07:00');
    expect(formatQuietHours(DEFAULT_QUIET_START, DEFAULT_QUIET_END)).toBe('22:00 to 07:00');
  });

  it('clamps out-of-range values to the defaults', () => {
    expect(formatQuietHours(25, -1)).toBe('22:00 to 07:00');
    expect(formatQuietHours(23, 6)).toBe('23:00 to 06:00');
  });

  it('builds the bottom-row note', () => {
    expect(quietHoursNote(22, 7)).toBe('22:00 to 07:00. Max 3 a day.');
  });
});

describe('quiet hours editor', () => {
  it('offers every hour 00:00 to 23:00', () => {
    expect(QUIET_HOUR_ITEMS).toHaveLength(24);
    expect(QUIET_HOUR_ITEMS[0]).toEqual({ value: 0, label: '00:00' });
    expect(QUIET_HOUR_ITEMS[23]).toEqual({ value: 23, label: '23:00' });
  });
  it('saves a window that wraps past midnight or not', () => {
    expect(quietHoursToSave(22, 7)).toEqual({ quiet_start: 22, quiet_end: 7 });
    expect(quietHoursToSave(13, 15)).toEqual({ quiet_start: 13, quiet_end: 15 });
  });
  it('refuses equal hours and anything outside 0-23 or not whole', () => {
    expect(quietHoursToSave(8, 8)).toBeNull();
    expect(quietHoursToSave(-1, 7)).toBeNull();
    expect(quietHoursToSave(22, 24)).toBeNull();
    expect(quietHoursToSave(21.5, 7)).toBeNull();
  });
});

