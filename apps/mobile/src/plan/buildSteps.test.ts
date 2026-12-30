import { describe, expect, it } from 'vitest';
import { buildProgress, buildSteps, currentStep, readyPauseMs } from './buildSteps';

const states = (e: 'pending' | 'active' | 'done', m: 'pending' | 'active' | 'done') => buildSteps(e, m).map((s) => s.state);

describe('building your plan', () => {
  it('starts with the calories done and nothing claimed beyond the real jobs', () => {
    expect(states('pending', 'pending')).toEqual(['done', 'pending', 'pending', 'pending', 'pending']);
    expect(states('active', 'active')).toEqual(['done', 'active', 'active', 'pending', 'pending']);
    expect(states('active', 'done')).toEqual(['done', 'active', 'done', 'active', 'pending']);
  });
  it('finishes every step only when both jobs are done', () => {
    expect(states('done', 'done')).toEqual(['done', 'done', 'done', 'done', 'done']);
    expect(buildProgress(buildSteps('done', 'done'))).toBe(1);
    expect(currentStep(buildSteps('done', 'done'))).toBe(5);
  });
  it('counts progress and points at the first unfinished step', () => {
    expect(buildProgress(buildSteps('done', 'active'))).toBeCloseTo(0.4);
    expect(currentStep(buildSteps('done', 'active'))).toBe(2);
  });
  it('does not pause with reduced motion', () => {
    expect(readyPauseMs(true)).toBe(0);
    expect(readyPauseMs(false)).toBeGreaterThan(0);
  });
});
