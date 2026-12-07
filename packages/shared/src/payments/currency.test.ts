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

import { type Currency, checkoutCurrency, currencyFor, formatMoney, parseCurrency, perDayMoney, priceRowFor, regionOfLocale } from './currency';

describe('regionOfLocale', () => {
  it('reads the region of a locale tag', () => {
    expect(regionOfLocale('pt-PT')).toBe('PT');
    expect(regionOfLocale('en_US')).toBe('US');
    expect(regionOfLocale('zh-Hant-TW')).toBe('TW');
  });
  it('is undefined without a region', () => {
    expect(regionOfLocale('en')).toBeUndefined();
    expect(regionOfLocale('es-419')).toBeUndefined();
    expect(regionOfLocale(undefined)).toBeUndefined();
  });
});

describe('currencyFor', () => {
  it('uses the country first, then the region of the language, then the time zone', () => {
    expect(currencyFor('en-US', 'Europe/Berlin', 'DE')).toBe('eur');
    expect(currencyFor('de-DE')).toBe('eur');
    expect(currencyFor('en-GB', 'Europe/London')).toBe('usd');
    expect(currencyFor('en', 'Europe/Lisbon')).toBe('eur');
    expect(currencyFor('en', 'America/New_York')).toBe('usd');
    expect(currencyFor('pt-BR', 'Europe/Paris')).toBe('usd'); // the language says Brazil: believe the region over the zone
  });
  it('is USD with nothing to go on', () => {
    expect(currencyFor()).toBe('usd');
    expect(currencyFor('', '')).toBe('usd');
  });
  it('includes Bulgaria, which joined the euro in 2026', () => expect(currencyFor('bg-BG')).toBe('eur'));
});

describe('parseCurrency', () => {
  it('accepts usd and eur in any case and refuses the rest', () => {
    expect(parseCurrency('EUR')).toBe('eur');
    expect(parseCurrency(' usd ')).toBe('usd');
    for (const bad of ['gbp', '', null, undefined, 5, {}, 'eur;drop']) expect(parseCurrency(bad), String(bad)).toBeNull();
  });
});

describe('formatMoney and perDayMoney', () => {
  it('shows the right symbol', () => {
    expect(formatMoney(999, 'eur')).toBe('€9.99');
    expect(formatMoney(999, 'usd')).toBe('$9.99');
  });
  it('per day: monthly over 30.4 days, annual over 365', () => {
    expect(perDayMoney(1999, 'month', 'usd')).toBe('$0.66');
    expect(perDayMoney(11999, 'year', 'eur')).toBe('€0.33');
  });
});

describe('checkoutCurrency (the server decides)', () => {
  it('uses the requested currency for a new customer', () => {
    expect(checkoutCurrency('eur', null)).toEqual({ ok: true, currency: 'eur' });
    expect(checkoutCurrency('USD', undefined)).toEqual({ ok: true, currency: 'usd' });
  });
  it('defaults to the customer currency, else USD', () => {
    expect(checkoutCurrency(undefined, 'eur')).toEqual({ ok: true, currency: 'eur' });
    expect(checkoutCurrency(undefined, null)).toEqual({ ok: true, currency: 'usd' });
  });
  it('refuses an unknown currency', () => {
    expect(checkoutCurrency('gbp', null)).toEqual({ ok: false, status: 400, error: 'Pick EUR or USD.' });
    expect(checkoutCurrency(42, 'eur')).toMatchObject({ ok: false, status: 400 });
  });
  it('locks to the currency of an existing customer', () => {
    expect(checkoutCurrency('usd', 'eur')).toEqual({ ok: false, status: 409, error: 'Your account bills in EUR.', locked: 'eur' });
    expect(checkoutCurrency('eur', 'eur')).toEqual({ ok: true, currency: 'eur' });
  });
  it('ignores a customer currency it does not sell in', () => expect(checkoutCurrency('eur', 'gbp')).toEqual({ ok: true, currency: 'eur' }));
});

describe('priceRowFor', () => {
  const rows: { lookup_key: string; currency?: Currency; cents: number }[] = [
    { lookup_key: 'pro_monthly', currency: 'usd', cents: 1999 },
    { lookup_key: 'pro_monthly', currency: 'eur', cents: 1899 },
    { lookup_key: 'basic_monthly', cents: 999 },
  ];
  it('finds the row of the currency', () => {
    expect(priceRowFor(rows, 'pro_monthly', 'eur')?.cents).toBe(1899);
    expect(priceRowFor(rows, 'pro_monthly', 'usd')?.cents).toBe(1999);
  });
  it('treats a row without a currency as USD', () => {
    expect(priceRowFor(rows, 'basic_monthly', 'usd')?.cents).toBe(999);
    expect(priceRowFor(rows, 'basic_monthly', 'eur')).toBeUndefined();
  });
});

import { pickCurrency } from './currency';

describe('pickCurrency', () => {
  it('a billing currency wins and locks the picker', () => {
    expect(pickCurrency({ locked: 'eur', stored: 'usd', saved: 'usd', fallback: 'usd' })).toEqual({ currency: 'eur', locked: true });
  });
  it('then the device choice, the saved profile choice and the regional default', () => {
    expect(pickCurrency({ stored: 'usd', saved: 'eur', fallback: 'eur' })).toEqual({ currency: 'usd', locked: false });
    expect(pickCurrency({ saved: 'usd', fallback: 'eur' })).toEqual({ currency: 'usd', locked: false });
    expect(pickCurrency({ fallback: 'eur' })).toEqual({ currency: 'eur', locked: false });
  });
  it('ignores values it does not sell in', () => {
    expect(pickCurrency({ locked: 'gbp', stored: 'jpy', saved: '', fallback: 'usd' })).toEqual({ currency: 'usd', locked: false });
  });
});
