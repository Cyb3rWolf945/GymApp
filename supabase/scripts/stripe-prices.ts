// Creates or updates the Stripe Products, Prices (USD + EUR through `currency_options`) and the FOUNDING coupon, then writes the
// price ids back to `plan_prices`. Idempotent: prices are found by lookup_key, products by metadata, so it is safe to re-run.
//
// Test mode (agents):  STRIPE_SECRET_KEY=sk_test_... pnpm tsx supabase/scripts/stripe-prices.ts
// Live (owner only):   STRIPE_SECRET_KEY=sk_live_... pnpm tsx supabase/scripts/stripe-prices.ts --live
// Write-back needs SUPABASE_ACCESS_TOKEN (and optionally SUPABASE_PROJECT_REF); without it the ids are only printed.
import {
  FOUNDING_COUPON, PAID_TIERS, PRICES, eurOptionParams, foundingCouponParams, hasEurOption, newPriceParams, stripeClient,
} from '../../packages/shared/src/payments/index.ts';
import { managementQuery as query } from '../../packages/shared/src/db/apply-remote.ts';

const key = process.env.STRIPE_SECRET_KEY ?? '';
const live = process.argv.includes('--live');
if (live ? !key.startsWith('sk_live_') : !key.startsWith('sk_test_')) {
  throw new Error(live ? 'Set STRIPE_SECRET_KEY to a live key (sk_live_...) to use --live.' : 'Set STRIPE_SECRET_KEY to a test-mode key (sk_test_...). Live keys are only used by the owner, with --live.');
}
const stripe = stripeClient(key);

type List<T> = { data: T[] };
type StripePrice = { id: string; currency_options?: { eur?: { unit_amount?: number | null; tax_behavior?: string | null } } };
const NAMES = { basic: 'Fuelift Basic', pro: 'Fuelift Pro', elite: 'Fuelift Elite' } as const;

async function main() {
  const productIds = new Map<string, string>();
  for (const tier of PAID_TIERS) {
    const found = await stripe<List<{ id: string }>>('GET', '/products/search', { query: `metadata['tier']:'${tier}' AND active:'true'` });
    const id = found.data[0]?.id ?? (await stripe<{ id: string }>('POST', '/products', { name: NAMES[tier], metadata: { tier } })).id;
    productIds.set(tier, id);
    console.log(`product ${tier}: ${id}`);
  }

  const ids = new Map<string, string>();
  for (const spec of PRICES) {
    const existing = await stripe<List<StripePrice>>('GET', '/prices', { lookup_keys: [spec.lookupKey], active: true, expand: ['data.currency_options'] });
    const found = existing.data[0];
    if (!found) {
      const created = await stripe<{ id: string }>('POST', '/prices', newPriceParams(spec, productIds.get(spec.tier)!));
      ids.set(spec.lookupKey, created.id);
      console.log(`price ${spec.lookupKey}: created ${created.id} (USD + EUR)`);
    } else if (!hasEurOption(found, spec)) {
      await stripe('POST', `/prices/${found.id}`, eurOptionParams(spec));
      ids.set(spec.lookupKey, found.id);
      console.log(`price ${spec.lookupKey}: ${found.id} now has the EUR option`);
    } else {
      ids.set(spec.lookupKey, found.id);
      console.log(`price ${spec.lookupKey}: up to date (${found.id})`);
    }
  }

  try {
    await stripe('GET', `/coupons/${FOUNDING_COUPON.id}`);
    await stripe('POST', `/coupons/${FOUNDING_COUPON.id}`, { currency_options: { eur: { amount_off: FOUNDING_COUPON.amountOffCentsEur } } });
    console.log('coupon FOUNDING: exists (EUR option set)');
  } catch {
    await stripe('POST', '/coupons', foundingCouponParams(productIds.get(FOUNDING_COUPON.tier)!));
    console.log('coupon FOUNDING: created');
  }

  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) {
    console.log('SUPABASE_ACCESS_TOKEN not set: price ids not written to plan_prices.');
    return;
  }
  const run = query(process.env.SUPABASE_PROJECT_REF ?? 'qcmpzjopinnqfmbkpqnp', token);
  for (const [lookupKey, id] of ids) {
    if (!/^[a-z_]+$/.test(lookupKey) || !/^price_[A-Za-z0-9]+$/.test(id)) throw new Error('Unexpected id format.');
    await run(`update public.plan_prices set stripe_price_id = '${id}' where lookup_key = '${lookupKey}' and variant = 'default'`);
  }
  console.log(`plan_prices: ${ids.size} price ids written (USD and EUR rows share one id).`);
}
void main();
