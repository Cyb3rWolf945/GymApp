import { describe, expect, it } from 'vitest';
import { navKind, homeHref } from './navHeaderLogic';

describe('navKind', () => {
  it('has no header on the tabs, the landing page and the generating screens', () => {
    for (const p of ['/', '/plan', '/nutrition', '/progress', '/settings', '/landing', '/generating', '/onboarding/generating', '/plan/']) expect(navKind(p, true)).toBe('none');
  });
  it('has no header on the welcome step', () => {
    expect(navKind('/onboarding/welcome', false)).toBe('none');
    expect(navKind('/onboarding/welcome/', false)).toBe('none');
  });
  it('has no header over the full-bleed scan camera stage', () => {
    expect(navKind('/scan-photo', true)).toBe('none');
    expect(navKind('/scan-photo/', true)).toBe('none');
  });
  it('has no header over the full-bleed summary hero', () => {
    expect(navKind('/workout-summary', true)).toBe('none');
    expect(navKind('/workout-summary/', true)).toBe('none');
  });
  it('goes home from every other signed-in screen', () => {
    for (const p of ['/workout', '/recipe/oats', '/exercise/squat', '/history/3', '/shopping', '/checkin', '/update-plan', '/weekly-changes', '/profile', '/profile/goal', '/memory', '/paywall', '/preview'])
      expect(navKind(p, true), p).toBe('home');
  });
  it('goes to the start page from the signed-out screens', () => {
    for (const p of ['/onboarding', '/onboarding/goal', '/sign-in', '/auth', '/reset-password']) expect(navKind(p, false), p).toBe('start');
  });
  it('sends legal pages home when signed in and to the start page when not', () => {
    expect(navKind('/legal/privacy', true)).toBe('home');
    expect(navKind('/legal/privacy', false)).toBe('start');
  });
});

describe('homeHref', () => {
  it('goes to Today when signed in and to the start page when signed out', () => {
    expect(homeHref('home')).toBe('/');
    expect(homeHref('start')).toBe('/landing');
  });
});
