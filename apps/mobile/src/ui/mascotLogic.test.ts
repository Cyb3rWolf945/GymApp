import { describe, expect, it } from 'vitest';
import { MASCOT_MOODS, mascotMotion, mascotPose } from './mascotLogic';

describe('mascot pose', () => {
  it('cheer closes the eyes in arcs, opens the mouth and raises both arms', () => {
    const p = mascotPose('kett', 'cheer');
    expect(p.eyes.open).toBe(false);
    expect(p.lids).not.toBe('');
    expect(p.mouthFilled).toBe(true);
    expect(p.hands.left[1]).toBeLessThan(mascotPose('kett', 'sad').hands.left[1]);
  });
  it('happy waves one hand; sad and think keep the eyes open with brows', () => {
    const happy = mascotPose('drop', 'happy');
    expect(happy.hands.right[1]).toBeLessThan(happy.hands.left[1]);
    for (const mood of ['sad', 'think'] as const) {
      expect(mascotPose('drop', mood).eyes.open).toBe(true);
      expect(mascotPose('drop', mood).brows).not.toBe('');
    }
  });
  it('only Iron frowns at rest, and each kind has its face at its own height', () => {
    expect(mascotPose('iron', 'happy').brows).not.toBe('');
    expect(mascotPose('blaze', 'happy').brows).toBe('');
    expect(mascotPose('blaze', 'happy').eyes.y).not.toBe(mascotPose('kett', 'happy').eyes.y);
  });
  it('every mood draws a mouth', () => {
    for (const mood of MASCOT_MOODS) expect(mascotPose('kett', mood).mouth).toMatch(/^M /);
  });
});

describe('mascot motion', () => {
  it('bobs at rest and wiggles when cheering', () => {
    expect(mascotMotion('happy', true, false)).toBe('bob');
    expect(mascotMotion('cheer', true, false)).toBe('wiggle');
  });
  it('is still with reduced motion or bob off', () => {
    expect(mascotMotion('cheer', true, true)).toBe('none');
    expect(mascotMotion('happy', false, false)).toBe('none');
  });
});
