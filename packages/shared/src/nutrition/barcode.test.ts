import { describe, expect, it } from 'vitest';
import { isValidBarcode } from './barcode';

describe('isValidBarcode', () => {
  it('accepts a real EAN-13', () => {
    expect(isValidBarcode('6291041500213')).toBe(true);
  });
  it('accepts a real UPC-A (12 digits)', () => {
    expect(isValidBarcode('036000291458')).toBe(true);
  });
  it('accepts a real EAN-8', () => {
    expect(isValidBarcode('96385074')).toBe(true);
  });
  it('trims surrounding spaces', () => {
    expect(isValidBarcode('  6291041500213  ')).toBe(true);
  });
  it('rejects a wrong check digit', () => {
    expect(isValidBarcode('6291041500214')).toBe(false); // correct ends in 3
    expect(isValidBarcode('036000291452')).toBe(false); // correct ends in 8
  });
  it('rejects letters, wrong length and empty strings', () => {
    expect(isValidBarcode('400638133393A')).toBe(false);
    expect(isValidBarcode('12345')).toBe(false);
    expect(isValidBarcode('12345678901234')).toBe(false); // 14 digits
    expect(isValidBarcode('')).toBe(false);
    expect(isValidBarcode('   ')).toBe(false);
    expect(isValidBarcode('6291 0415 0021 3')).toBe(false); // inner spaces are not trimmed
  });
});
