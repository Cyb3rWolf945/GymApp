import { describe, expect, it } from 'vitest';
import { backLabel, emptyTrail, observePath, previousPath } from './navHistory';

describe('observePath', () => {
  it('starts with no direction and no previous screen', () => {
    const t = observePath(emptyTrail(), '/plan');
    expect(t.direction).toBe('none');
    expect(previousPath(t)).toBeNull();
  });
  it('pushes going forward and pops going back', () => {
    let t = observePath(emptyTrail(), '/plan');
    t = observePath(t, '/recipe/1');
    expect(t.direction).toBe('push');
    expect(previousPath(t)).toBe('/plan');
    t = observePath(t, '/plan');
    expect(t.direction).toBe('pop');
    expect(t.paths).toEqual(['/plan']);
  });
  it('ignores the same path seen again (render after render)', () => {
    let t = observePath(observePath(emptyTrail(), '/plan'), '/settings');
    const again = observePath(t, '/settings/');
    expect(again).toBe(t);
    t = observePath(again, '/settings');
    expect(t.direction).toBe('push');
  });
  it('keeps the trail bounded', () => {
    let t = emptyTrail();
    for (let i = 0; i < 200; i++) t = observePath(t, `/p/${i}`);
    expect(t.paths.length).toBeLessThanOrEqual(50);
  });
});

describe('backLabel', () => {
  it('shows a short previous title', () => expect(backLabel('Settings', 'Back')).toBe('Settings'));
  it('falls back to Back for a long or missing title', () => {
    expect(backLabel('A very long screen title', 'Back')).toBe('Back');
    expect(backLabel(null, 'Back')).toBe('Back');
    expect(backLabel('  ', 'Back')).toBe('Back');
  });
});
