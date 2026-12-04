import { describe, expect, it } from 'vitest';
import { galleryEnabled } from './gallery';

describe('galleryEnabled', () => {
  it('is on in a dev build or with the flag, off otherwise', () => {
    expect(galleryEnabled(undefined, true)).toBe(true);
    expect(galleryEnabled('1', false)).toBe(true);
    expect(galleryEnabled(undefined, false)).toBe(false);
    expect(galleryEnabled('0', false)).toBe(false);
    expect(galleryEnabled('true', false)).toBe(false);
  });
});
