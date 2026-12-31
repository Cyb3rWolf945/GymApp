import { describe, expect, it } from 'vitest';
import { setRowText, setText, targetReps } from './setRows';

const base = { weightKg: 0, reps: 10, repsMin: 8, repsMax: 10, isNext: false };

describe('set row text', () => {
  it('writes a weight and reps, or just reps', () => {
    expect(setText(40, 10)).toBe('40 kg × 10');
    expect(setText(0, 10)).toBe('10 reps');
    expect(targetReps(8, 10)).toBe('8–10');
    expect(targetReps(10, 10)).toBe('10');
  });
  it('done shows what was logged, current what is dialled in', () => {
    expect(setRowText({ ...base, state: 'done', logged: { weightKg: 50, reps: 9 } }).main).toBe('50 kg × 9');
    expect(setRowText({ ...base, state: 'current', weightKg: 45, reps: 8 }).main).toBe('45 kg × 8');
  });
  it('upcoming sets show their target, not "Up next"', () => {
    expect(setRowText({ ...base, state: 'upcoming' })).toEqual({ main: '8–10 reps', meta: undefined });
    expect(setRowText({ ...base, state: 'upcoming', weightKg: 40 }).main).toBe('40 kg × 8–10');
  });
  it('only the next set carries "Up next", next to last time', () => {
    expect(setRowText({ ...base, state: 'upcoming', isNext: true }).meta).toBe('Up next');
    expect(setRowText({ ...base, state: 'upcoming', isNext: true, lastTime: 'Last time 40 × 10' }).meta).toBe('Up next · Last time 40 × 10');
    expect(setRowText({ ...base, state: 'upcoming', lastTime: 'Last time 40 × 10' }).meta).toBe('Last time 40 × 10');
  });
});
