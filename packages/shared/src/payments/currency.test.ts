import { describe, expect, it } from 'vitest';
import { currencyForRegion, formatPrice } from './currency';

describe('currencyForRegion', () => {
  it('maps euro-area codes to EUR', () => {
    for (const c of ['DE', 'FR', 'ES', 'IT', 'NL', 'PT']) expect(currencyForRegion(c), c).toBe('EUR');
  });
  it('maps everything else to USD', () => {
    for (const c of ['US', 'GB', 'BR', 'JP']) expect(currencyForRegion(c), c).toBe('USD');
  });
  it('handles undefined, lowercase and unknown regions as USD', () => {
    expect(currencyForRegion(undefined)).toBe('USD');
    expect(currencyForRegion('de')).toBe('EUR');
    expect(currencyForRegion('us')).toBe('USD');
    expect(currencyForRegion('ZZ')).toBe('USD');
    expect(currencyForRegion('')).toBe('USD');
  });
});

describe('formatPrice', () => {
  it('formats cents in USD and EUR', () => {
    expect(formatPrice(1999, 'USD')).toBe('$19.99');
    expect(formatPrice(1999, 'EUR')).toBe('€19.99');
  });
  it('formats 0 cents', () => {
    expect(formatPrice(0, 'USD')).toBe('$0.00');
  });
  it('formats a large amount', () => {
    expect(formatPrice(123456789, 'USD')).toBe('$1,234,567.89');
  });
});
