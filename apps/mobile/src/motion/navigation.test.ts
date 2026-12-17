import { describe, expect, it } from 'vitest';
import { motion } from '../theme/tokens';
import { stackAnimation, stackScreenOptions, transitionDuration, transitionFor, transitionOffset } from './navigation';

describe('transitionFor', () => {
  it('tabs cross-fade, the quiz and landing animate themselves, details rise, everything else pushes', () => {
    for (const p of ['/', '/plan', '/nutrition', '/progress', '/settings', '/plan/']) expect(transitionFor(p)).toBe('tab');
    for (const p of ['/landing', '/generating', '/onboarding', '/onboarding/goal', '/onboarding/generating']) expect(transitionFor(p)).toBe('none');
    for (const p of ['/recipe/oats', '/exercise/squat', '/history/3']) expect(transitionFor(p)).toBe('sheet');
    for (const p of ['/workout', '/shopping', '/checkin', '/profile', '/profile/goal', '/memory', '/paywall', '/legal/privacy', '/sign-in', '/auth']) expect(transitionFor(p)).toBe('push');
  });
});

describe('offsets and durations', () => {
  it('slides a push in from the right, raises a sheet, and only fades with reduced motion', () => {
    expect(transitionOffset('push', false)).toEqual({ x: motion.slide, y: 0 });
    expect(transitionOffset('sheet', false)).toEqual({ x: 0, y: motion.slide });
    for (const k of ['push', 'sheet', 'tab', 'none'] as const) {
      expect(transitionOffset(k, true)).toEqual({ x: 0, y: 0 });
    }
    expect(transitionOffset('tab', false)).toEqual({ x: 0, y: 0 });
  });
  it('is short with reduced motion', () => {
    expect(transitionDuration(false)).toBe(motion.duration.base);
    expect(transitionDuration(true)).toBe(motion.duration.fast);
  });
  it('brings a screen in from the left when going back, and does not make a sheet rise on the way back', () => {
    expect(transitionOffset('push', false, 'pop').x).toBeLessThan(0);
    expect(transitionOffset('push', false, 'push').x).toBeGreaterThan(0);
    expect(transitionOffset('sheet', false, 'pop')).toEqual({ x: 0, y: 0 });
    expect(transitionOffset('push', true, 'pop')).toEqual({ x: 0, y: 0 });
  });
});

describe('stack config', () => {
  it('uses the native slides on a phone, and a fade on the web or with reduced motion', () => {
    expect(stackAnimation('push', false, false)).toBe('default');
    expect(stackAnimation('sheet', false, false)).toBe('slide_from_bottom');
    expect(stackAnimation('push', false, true)).toBe('fade');
    expect(stackAnimation('sheet', true, false)).toBe('fade');
    expect(stackAnimation('fade', false, false)).toBe('fade');
  });
  it('every navigator gets the same header, background, durations', () => {
    const a = stackScreenOptions({ reduced: false, web: false, background: '#123456' });
    expect(a).toMatchObject({ headerShown: false, animation: 'default', animationDuration: motion.duration.base, contentStyle: { backgroundColor: '#123456' } });
    expect(stackScreenOptions({ reduced: true, web: false, background: '#123456' })).toMatchObject({ animation: 'fade', animationDuration: motion.duration.fast });
    expect(stackScreenOptions({ reduced: false, web: false, background: '#1', kind: 'none' }).animation).toBe('none');
  });
});
