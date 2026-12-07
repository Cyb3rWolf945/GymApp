import { describe, expect, it } from 'vitest';
import { encodeForm } from './stripe-api';
import { FOUNDING_COUPON, PRICES, priceByKey } from './pricing';
import { eurOptionParams, foundingCouponParams, hasEurOption, newPriceParams } from './stripeCatalog';
import { type PlanPriceRow, resolvePrices } from './variants';

const pro = priceByKey('pro_annual')!;

describe('Stripe catalogue payloads', () => {
  it('a new price is USD with an inclusive EUR option', () => {
    const p = newPriceParams(pro, 'prod_1');
    expect(p).toMatchObject({ currency: 'usd', unit_amount: 11999, lookup_key: 'pro_annual', currency_options: { eur: { unit_amount: 11999, tax_behavior: 'inclusive' } } });
    expect(encodeForm(p)).toContain('currency_options%5Beur%5D%5Btax_behavior%5D=inclusive');
  });
  it('every plan has a EUR amount', () => {
    for (const spec of PRICES) expect(spec.eurCents, spec.lookupKey).toBeGreaterThan(0);
  });
  it('detects whether the EUR option is right', () => {
    expect(hasEurOption({ currency_options: { eur: { unit_amount: 11999, tax_behavior: 'inclusive' } } }, pro)).toBe(true);
    expect(hasEurOption({ currency_options: { eur: { unit_amount: 11999, tax_behavior: 'exclusive' } } }, pro)).toBe(false);
    expect(hasEurOption({ currency_options: { eur: { unit_amount: 999, tax_behavior: 'inclusive' } } }, pro)).toBe(false);
    expect(hasEurOption({}, pro)).toBe(false);
    expect(eurOptionParams(pro)).toEqual({ currency_options: { eur: { unit_amount: 11999, tax_behavior: 'inclusive' } } });
  });
  it('the founding coupon works in both currencies', () => {
    expect(foundingCouponParams('prod_1')).toMatchObject({
      id: 'FOUNDING', amount_off: FOUNDING_COUPON.amountOffCents, currency: 'usd', currency_options: { eur: { amount_off: FOUNDING_COUPON.amountOffCentsEur } },
    });
  });
});

describe('resolvePrices by currency', () => {
  const row = (lookup_key: string, currency: 'usd' | 'eur', variant = 'default'): PlanPriceRow => {
    const spec = priceByKey(lookup_key)!;
    return { lookup_key, tier: spec.tier, interval: spec.interval, cents: currency === 'eur' ? spec.eurCents : spec.cents, variant, stripe_price_id: null, active: true, currency };
  };
  const all = PRICES.flatMap((p) => [row(p.lookupKey, 'usd'), row(p.lookupKey, 'eur')]);
  it('returns one set per currency', () => {
    const usd = resolvePrices(all, 'u1', 'usd').prices;
    const eur = resolvePrices(all, 'u1', 'eur').prices;
    expect(usd).toHaveLength(6);
    expect(eur).toHaveLength(6);
    expect(usd.every((r) => r.currency === 'usd')).toBe(true);
    expect(eur.every((r) => r.currency === 'eur')).toBe(true);
  });
  it('defaults to USD, and treats rows without a currency as USD', () => {
    expect(resolvePrices(all, 'u1').prices.every((r) => r.currency === 'usd')).toBe(true);
    const legacy = PRICES.map((p) => ({ ...row(p.lookupKey, 'usd'), currency: undefined }));
    expect(resolvePrices(legacy, 'u1').prices).toHaveLength(6);
    expect(resolvePrices(legacy, 'u1', 'eur').prices).toEqual([]);
  });
  it('a currency with an incomplete set shows nothing', () => {
    const partial = all.filter((r) => !(r.currency === 'eur' && r.lookup_key === 'pro_annual'));
    expect(resolvePrices(partial, 'u1', 'eur').prices).toEqual([]);
    expect(resolvePrices(partial, 'u1', 'usd').prices).toHaveLength(6);
  });
});
