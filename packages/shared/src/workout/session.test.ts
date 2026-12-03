import { describe, expect, it } from 'vitest';
import { canLogSet } from './session';

describe('canLogSet', () => {
  it('needs a positive weight except for bodyweight exercises', () => {
    expect(canLogSet(0, false)).toBe(false);
    expect(canLogSet(2.5, false)).toBe(true);
    expect(canLogSet(0, true)).toBe(true);
  });
});
