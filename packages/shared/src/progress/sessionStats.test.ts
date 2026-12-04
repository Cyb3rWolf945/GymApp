import { describe, expect, it } from 'vitest';
import { sessionStats } from './sessionStats.ts';

const s = (a: string, b: string | null) => ({ startedAt: `2026-11-20T${a}:00Z`, finishedAt: b ? `2026-11-20T${b}:00Z` : null });

describe('sessionStats', () => {
  it('counts finished workouts and averages their length', () => {
    expect(sessionStats([s('10:00', '10:50'), s('10:00', '11:10'), s('09:00', null)])).toEqual({ count: 2, avgMinutes: 60 });
  });
  it('ignores impossible lengths in the average but still counts the workout', () => {
    expect(sessionStats([s('10:00', '10:30'), { startedAt: '2026-11-20T10:00:00Z', finishedAt: '2026-11-21T10:00:00Z' }])).toEqual({ count: 2, avgMinutes: 30 });
  });
  it('is empty without workouts', () => {
    expect(sessionStats([])).toEqual({ count: 0, avgMinutes: null });
  });
});
