import { describe, expect, it } from 'vitest';
import { checkinSummary, scaleValue, type ScaleLevel } from './summary';

const good: ScaleLevel = { label: 'Good', icon: 'flash-outline' };
const labels = { weight: (kg: number) => `Weight: ${kg} kg`, energy: 'Energy', sleep: 'Sleep', workouts: (d: number, p: number) => `Workouts: ${d} of ${p} planned`, note: 'Note' };

describe('checkinSummary', () => {
  it('lists every answer in the order of the questions', () => {
    const rows = checkinSummary({ weightKg: 80.5, energy: good, sleep: { label: 'Fair', icon: 'moon-outline' }, workoutsDone: 2, workoutsPlanned: 3, note: ' Knee felt tight. ', labels });
    expect(rows.map((r) => [r.key, r.label, r.value])).toEqual([
      ['weight', 'Weight: 80.5 kg', ''],
      ['energy', 'Energy', 'Good'],
      ['sleep', 'Sleep', 'Fair'],
      ['workouts', 'Workouts: 2 of 3 planned', ''],
      ['note', 'Note', 'Knee felt tight.'],
    ]);
  });
  it('leaves out what was skipped (no weight, no note)', () => {
    const rows = checkinSummary({ weightKg: null, energy: good, sleep: good, workoutsDone: 0, workoutsPlanned: 3, note: '  ', labels });
    expect(rows.map((r) => r.key)).toEqual(['energy', 'sleep', 'workouts']);
  });
});

describe('scaleValue', () => {
  it('maps a tile index to 1–5', () => {
    expect(scaleValue(0)).toBe(1);
    expect(scaleValue(4)).toBe(5);
    expect(scaleValue(null)).toBeNull();
    expect(scaleValue(5)).toBeNull();
    expect(scaleValue(-1)).toBeNull();
  });
});
