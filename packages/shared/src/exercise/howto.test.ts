import { describe, expect, it } from 'vitest';
import { MUSCLE_IDS } from '../catalog/catalog.ts';
import { bestSet, demoPhase, paintedRegions, REGION_OF_MUSCLE } from './howto.ts';

describe('demoPhase', () => {
  it('sets up first, finishes last, moves in between', () => {
    expect([0, 1, 2, 3].map((i) => demoPhase(i, 4))).toEqual(['setup', 'move', 'move', 'finish']);
  });
});

describe('paintedRegions', () => {
  it('places every catalog muscle somewhere', () => {
    expect(MUSCLE_IDS.every((m) => REGION_OF_MUSCLE[m])).toBe(true);
  });
  it('keeps a main muscle main', () => {
    const r = paintedRegions({ primary: ['pectoralis_major'], secondary: ['serratus_anterior', 'triceps_brachii'] });
    expect([...r]).toEqual([['chest', 'main'], ['arms', 'helps']]);
  });
});

describe('bestSet', () => {
  const set = (weightKg: number, reps: number, day: string, slug = 'bench') => ({ slug, name: slug, weightKg, reps, loggedAt: `${day}T10:00:00Z` });
  it('takes the strongest set of this exercise', () => {
    expect(bestSet([set(60, 8, '2026-12-01'), set(62.5, 8, '2026-12-21'), set(200, 5, '2026-12-22', 'squat')], 'bench')).toEqual({ weightKg: 62.5, reps: 8, date: '2026-12-21' });
    expect(bestSet([set(0, 8, '2026-12-01')], 'bench')).toBeNull();
  });
});
