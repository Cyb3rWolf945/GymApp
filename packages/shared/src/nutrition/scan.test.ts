import { describe, expect, it } from 'vitest';
import { SCAN_MAX_IMAGE_BYTES, ScanModelSchema, checkImage, monthStartIso, resolveScan, scanAllowed } from './scan';

const b64 = (bytes: number[], pad = 0) => {
  const all = new Uint8Array(bytes.length + pad);
  all.set(bytes);
  return Buffer.from(all).toString('base64');
};
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0];

describe('checkImage', () => {
  it('accepts a JPEG, PNG or WebP and returns a data URL', () => {
    for (const [bytes, type] of [[JPEG, 'image/jpeg'], [PNG, 'image/png'], [WEBP, 'image/webp']] as const) {
      const r = checkImage(b64(bytes));
      expect(r).toMatchObject({ ok: true, mediaType: type });
      expect(r.ok && r.dataUrl.startsWith(`data:${type};base64,`)).toBe(true);
    }
  });
  it('accepts a data URL prefix and ignores whitespace', () => {
    expect(checkImage(`data:image/jpeg;base64,${b64(JPEG).slice(0, 4)}\n${b64(JPEG).slice(4)}`).ok).toBe(true);
  });
  it('refuses a missing photo, a photo over 1.5 MB, and something that is not an image', () => {
    expect(checkImage(undefined)).toEqual({ ok: false, reason: 'missing' });
    expect(checkImage('')).toEqual({ ok: false, reason: 'missing' });
    expect(checkImage(b64(JPEG, SCAN_MAX_IMAGE_BYTES))).toEqual({ ok: false, reason: 'too_large' });
    expect(checkImage('A'.repeat(3_000_000))).toEqual({ ok: false, reason: 'too_large' });
    expect(checkImage(b64([0x25, 0x50, 0x44, 0x46, 1, 2, 3, 4]))).toEqual({ ok: false, reason: 'not_an_image' }); // a PDF
    expect(checkImage('!!!not base64!!!')).toEqual({ ok: false, reason: 'not_an_image' });
  });
  it('accepts a photo just under the limit', () => {
    expect(checkImage(b64(JPEG, SCAN_MAX_IMAGE_BYTES - JPEG.length)).ok).toBe(true);
    expect(checkImage(b64(JPEG, SCAN_MAX_IMAGE_BYTES - JPEG.length + 1)).ok).toBe(false);
  });
});

describe('scanAllowed', () => {
  it('has no scans on Basic or without a plan', () => {
    expect(scanAllowed('basic', 0, 0)).toEqual({ allowed: false, reason: 'no_plan' });
    expect(scanAllowed('none', 0, 0)).toEqual({ allowed: false, reason: 'no_plan' });
    expect(scanAllowed('mystery', 0, 0)).toEqual({ allowed: false, reason: 'no_plan' });
  });
  it('gives Pro 60 a month and says how many are left after this one', () => {
    expect(scanAllowed('pro', 0, 0)).toEqual({ allowed: true, left: 59 });
    expect(scanAllowed('pro', 59, 0)).toEqual({ allowed: true, left: 0 });
    expect(scanAllowed('pro', 60, 0)).toEqual({ allowed: false, reason: 'monthly' });
  });
  it('gives Elite a much higher fair-use ceiling', () => {
    expect(scanAllowed('elite', 499, 0)).toEqual({ allowed: true, left: 0 });
    expect(scanAllowed('elite', 500, 0)).toEqual({ allowed: false, reason: 'monthly' });
  });
  it('limits scans per minute for every plan', () => {
    expect(scanAllowed('elite', 0, 5)).toEqual({ allowed: false, reason: 'rate' });
    expect(scanAllowed('pro', 0, 4).allowed).toBe(true);
  });
  it('the month starts on the 1st at midnight UTC', () => {
    expect(monthStartIso(new Date('2026-12-05T20:00:00Z'))).toBe('2026-12-01T00:00:00.000Z');
  });
});

describe('ScanModelSchema', () => {
  it('takes a list of foods and refuses extras it should not trust', () => {
    expect(ScanModelSchema.safeParse({ items: [{ name: 'cooked rice', grams: 150, confidence: 'high' }] }).success).toBe(true);
    expect(ScanModelSchema.safeParse({ items: [] }).success).toBe(true);
    for (const bad of [{ items: [{ name: '', grams: 100, confidence: 'high' }] }, { items: [{ name: 'x', grams: 0, confidence: 'high' }] }, { items: [{ name: 'x', grams: 3000, confidence: 'high' }] }, { items: [{ name: 'x', grams: 10, confidence: 'sure' }] }, { items: new Array(13).fill({ name: 'x', grams: 10, confidence: 'low' }) }, {}]) {
      expect(ScanModelSchema.safeParse(bad).success).toBe(false);
    }
  });
  it('drops fields it does not know, such as a calorie number the model made up', () => {
    const r = ScanModelSchema.parse({ items: [{ name: 'cake', grams: 100, confidence: 'low', kcal: 9999 }] });
    expect(r.items[0]).toEqual({ name: 'cake', grams: 100, confidence: 'low' });
  });
});

describe('resolveScan', () => {
  const catalog = [
    { id: 'rice', name: 'Cooked rice', per100: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 } },
    { id: 'chicken', name: 'Chicken breast', per100: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 } },
  ];
  it('works the macros out from the catalogue for the estimated grams', () => {
    const r = resolveScan({ items: [{ name: 'cooked rice', grams: 150, confidence: 'high' }] }, catalog);
    expect(r).toEqual([{ name: 'cooked rice', grams: 150, confidence: 'high', match: { id: 'rice', name: 'Cooked rice', per100: catalog[0].per100, macros: { kcal: 195, proteinG: 4.1, carbsG: 42, fatG: 0.5 } } }]);
  });
  it('keeps an unknown food without numbers instead of guessing', () => {
    const r = resolveScan({ items: [{ name: 'dragon fruit', grams: 80, confidence: 'medium' }] }, catalog);
    expect(r[0].match).toBeNull();
    expect(r[0].grams).toBe(80);
  });
  it('merges the same food named twice, adding the grams and keeping the lower confidence', () => {
    const r = resolveScan({ items: [{ name: 'Chicken breast', grams: 100, confidence: 'high' }, { name: 'chicken breast', grams: 50, confidence: 'low' }] }, catalog);
    expect(r).toHaveLength(1);
    expect(r[0].grams).toBe(150);
    expect(r[0].confidence).toBe('low');
    expect(r[0].match?.macros.kcal).toBe(248);
  });
  it('is empty when no food was seen', () => {
    expect(resolveScan({ items: [] }, catalog)).toEqual([]);
  });
});
