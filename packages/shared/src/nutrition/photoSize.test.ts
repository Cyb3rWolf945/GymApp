import { describe, expect, it } from 'vitest';
import { fitPhoto, jpegUnderLimit, PHOTO_MAX_BASE64_CHARS } from './photoSize';

const url = (chars: number) => `data:image/jpeg;base64,${'a'.repeat(chars)}`;

describe('fitPhoto', () => {
  it('shrinks the long side to 1280 and keeps the shape', () => {
    expect(fitPhoto(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitPhoto(1080, 1920)).toEqual({ width: 720, height: 1280 });
  });
  it('never enlarges and never returns an empty size', () => {
    expect(fitPhoto(640, 480)).toEqual({ width: 640, height: 480 });
    expect(fitPhoto(0, 0)).toEqual({ width: 1, height: 1 });
  });
});

describe('jpegUnderLimit', () => {
  it('returns the first quality that fits', () => {
    const tried: number[] = [];
    const out = jpegUnderLimit((q) => {
      tried.push(q);
      return url(q > 0.6 ? PHOTO_MAX_BASE64_CHARS + 1 : 100);
    });
    expect(out).toHaveLength(100);
    expect(tried).toEqual([0.8, 0.6]);
  });
  it('accepts a picture exactly at the limit', () => {
    expect(jpegUnderLimit(() => url(PHOTO_MAX_BASE64_CHARS))).toHaveLength(PHOTO_MAX_BASE64_CHARS);
  });
  it('gives up when nothing fits or the canvas cannot be read', () => {
    expect(jpegUnderLimit(() => url(PHOTO_MAX_BASE64_CHARS + 1))).toBeNull();
    expect(jpegUnderLimit(() => 'data:,')).toBeNull();
  });
});
