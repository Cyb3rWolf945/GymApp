import { FOUNDING_COUPON, type PriceSpec } from './pricing.ts';

// What `supabase/scripts/stripe-prices.ts` sends to Stripe, as pure functions so it can be unit-tested.
// One Price per plan: USD is the price's own currency, EUR is a currency option. EUR is VAT-inclusive (EU consumer rule).

/** Body for POST /prices (a new plan). */
export function newPriceParams(spec: PriceSpec, productId: string) {
  return {
    product: productId,
    currency: 'usd',
    unit_amount: spec.cents,
    recurring: { interval: spec.interval },
    lookup_key: spec.lookupKey,
    metadata: { tier: spec.tier },
    currency_options: { eur: { unit_amount: spec.eurCents, tax_behavior: 'inclusive' as const } },
  };
}

/** Body for POST /prices/{id} on a price that exists: adds or refreshes the EUR option (the USD amount of a price cannot change). */
export const eurOptionParams = (spec: PriceSpec) => ({ currency_options: { eur: { unit_amount: spec.eurCents, tax_behavior: 'inclusive' as const } } });

/** True when the existing Stripe price already carries the right EUR option. */
export function hasEurOption(price: { currency_options?: { eur?: { unit_amount?: number | null; tax_behavior?: string | null } } }, spec: PriceSpec): boolean {
  const eur = price.currency_options?.eur;
  return eur?.unit_amount === spec.eurCents && eur?.tax_behavior === 'inclusive';
}

/** Body for creating the FOUNDING coupon: the same discount in both currencies. */
export const foundingCouponParams = (productId: string) => ({
  id: FOUNDING_COUPON.id,
  name: 'Founding member',
  amount_off: FOUNDING_COUPON.amountOffCents,
  currency: 'usd',
  duration: 'once',
  applies_to: { products: [productId] },
  currency_options: { eur: { amount_off: FOUNDING_COUPON.amountOffCentsEur } },
});
