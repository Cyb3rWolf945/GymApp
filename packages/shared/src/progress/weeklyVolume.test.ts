import { describe, expect, it } from 'vitest';
import { averageVolume, formatVolumeKg, niceCeiling, periodTotals, weekOverWeek, weekStarts, weeklyVolumes } from './weeklyVolume.ts';

const NOW = new Date(2026, 10, 25, 12, 0, 0); // Wednesday 25 Nov 2026 (local)
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 0, 0).toISOString();

describe('weekStarts', () => {
  it('lists the Mondays, oldest first, ending with this week', () => {
    const s = weekStarts(NOW, 3);
    expect(s).toEqual(['2026-11-09', '2026-11-16', '2026-11-23']);
  });
});

describe('weeklyVolumes', () => {
  const workouts = [
    { startedAt: at(2026, 11, 24), volume: 5000 }, // this week
    { startedAt: at(2026, 11, 23), volume: 3000 }, // this week (Monday)
    { startedAt: at(2026, 11, 22), volume: 2000 }, // last week (Sunday)
    { startedAt: at(2026, 11, 2), volume: 4000 }, // three weeks back
    { startedAt: at(2026, 11, 24), volume: 0 }, // nothing logged: not counted
    { startedAt: at(2020, 1, 1), volume: 9999 }, // outside the window
    { startedAt: 'not a date', volume: 10 },
  ];
  const weeks = weeklyVolumes(workouts, NOW, 4);
  it('sums each week, counts sessions, keeps empty weeks as gaps and marks the current week', () => {
    expect(weeks.map((w) => [w.weekStart, w.volume, w.sessions])).toEqual([
      ['2026-11-02', 4000, 1],
      ['2026-11-09', 0, 0],
      ['2026-11-16', 2000, 1],
      ['2026-11-23', 8000, 2],
    ]);
    expect(weeks.map((w) => w.current)).toEqual([false, false, false, true]);
  });
  it('compares this week with last week', () => {
    expect(weekOverWeek(weeks)).toEqual({ thisWeek: 8000, lastWeek: 2000, changePercent: 300 });
    expect(weekOverWeek(weeks.slice(1, 3))!.changePercent).toBeNull(); // last week had nothing
    expect(weekOverWeek(weeks.slice(0, 1))).toBeNull();
  });
  it('averages the last four weeks, empty weeks counting as zero', () => {
    expect(averageVolume(weeks)).toBe(3500);
    expect(averageVolume([])).toBeNull();
  });
});

describe('formatting', () => {
  it('rounds kilograms for a chart', () => {
    expect(formatVolumeKg(0)).toBe('0 kg');
    expect(formatVolumeKg(950)).toBe('950 kg');
    expect(formatVolumeKg(12400)).toBe('12.4k kg');
    expect(formatVolumeKg(12449)).toBe('12.4k kg');
    expect(formatVolumeKg(120300)).toBe('120k kg');
    expect(formatVolumeKg(-5)).toBe('0 kg');
  });
  it('picks a round top for the axis', () => {
    expect(niceCeiling(0)).toBe(1);
    expect(niceCeiling(8300)).toBe(10000);
    expect(niceCeiling(12400)).toBe(20000);
    expect(niceCeiling(2200)).toBe(2500);
    expect(niceCeiling(1000)).toBe(1000);
  });
});

describe('periodTotals', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  const rows = [
    { startedAt: '2026-12-03T10:00:00Z', volume: 1000 },
    { startedAt: '2026-11-20T10:00:00Z', volume: 2000 },
    { startedAt: '2026-10-01T10:00:00Z', volume: 4000 },
  ];
  it('counts the workouts and volume inside the period only', () => {
    expect(periodTotals(rows, now, 7)).toEqual({ workouts: 1, volume: 1000 });
    expect(periodTotals(rows, now, 30)).toEqual({ workouts: 2, volume: 3000 });
    expect(periodTotals([], now, 7)).toEqual({ workouts: 0, volume: 0 });
  });
});
