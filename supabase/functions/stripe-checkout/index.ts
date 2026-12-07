// Edge Function: stripe-checkout. POST { priceKey, currency?, founding?, returnTo? } with the user's JWT -> { url } of a Stripe Checkout page (web).
// Prices are resolved by lookup_key (see packages/shared/src/payments/pricing.ts); the trial applies to annual plans only.
import { createClient } from '@supabase/supabase-js';
import { FOUNDING_COUPON, type PlanPriceRow, checkoutCurrency, priceByKey, priceRowFor, resolvePrices, stripeClient } from '../../../packages/shared/src/payments/index.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: 'Sign in to continue.' });

  const body = (await req.json().catch(() => null)) as { priceKey?: string; currency?: string; founding?: boolean; returnTo?: string } | null;
  const spec = body?.priceKey ? priceByKey(body.priceKey) : undefined;
  if (!spec) return json(400, { error: 'Pick a plan.' });
  const founding = body?.founding === true && spec.lookupKey === FOUNDING_COUPON.lookupKey;

  const stripe = stripeClient(Deno.env.get('STRIPE_SECRET_KEY')!);

  // One Stripe customer per user, and a customer can only be billed in one currency: once they have one, it decides.
  // The client only asks; the amount always comes from plan_prices / Stripe, never from the request.
  const { data: ent } = await admin.from('entitlements').select('stripe_customer_id,currency').eq('user_id', user.id).maybeSingle();
  let customer = ent?.stripe_customer_id ?? null;
  let customerCurrency: string | null = ent?.currency ?? null;
  if (customer && !customerCurrency) customerCurrency = (await stripe<{ currency?: string | null }>('GET', `/customers/${customer}`)).currency ?? null;
  const picked = checkoutCurrency(body?.currency, customerCurrency);
  if (!picked.ok) return json(picked.status, { error: picked.error, ...(picked.locked ? { locked: picked.locked } : {}) });
  const currency = picked.currency;

  // The price comes from plan_prices (so it changes without a deploy). The A/B variant is chosen here from the
  // user id, never trusted from the client. No stripe_price_id on the row = resolve by lookup_key in Stripe.
  const { data: rows } = await admin.from('plan_prices').select('lookup_key,tier,interval,cents,variant,stripe_price_id,active,currency').eq('active', true);
  const row = priceRowFor(resolvePrices((rows ?? []) as PlanPriceRow[], user.id, currency).prices, spec.lookupKey, currency);
  if (!row) return json(500, { error: 'This plan is not available yet.' });
  let priceId = row.stripe_price_id ?? null;
  if (!priceId) {
    const prices = await stripe<{ data: { id: string }[] }>('GET', '/prices', { lookup_keys: [spec.lookupKey], active: true });
    priceId = prices.data[0]?.id ?? null;
  }
  if (!priceId) return json(500, { error: 'This plan is not available yet.' });
  const price = { id: priceId };

  if (!customer) {
    customer = (await stripe<{ id: string }>('POST', '/customers', { email: user.email, metadata: { user_id: user.id } })).id;
    await admin.from('entitlements').upsert({ user_id: user.id, stripe_customer_id: customer } as never);
  }

  const appUrl = Deno.env.get('APP_URL') ?? 'http://localhost:8081';
  const session = await stripe<{ url: string }>('POST', '/checkout/sessions', {
    mode: 'subscription',
    currency, // one Price carries USD and EUR (currency_options): this picks which
    customer,
    client_reference_id: user.id,
    line_items: [{ price: price.id, quantity: 1 }],
    subscription_data: { metadata: { user_id: user.id, price_variant: row.variant }, trial_period_days: spec.trialDays > 0 ? spec.trialDays : undefined },
    discounts: founding ? [{ coupon: FOUNDING_COUPON.id }] : undefined,
    success_url: `${appUrl}/?checkout=success`,
    // Cancelling from the account modal (E-62) comes back to it; from the paywall page, back to the paywall.
    cancel_url: body?.returnTo === 'account_modal' ? `${appUrl}/?checkout=cancelled` : `${appUrl}/paywall`,
  });
  return json(200, { url: session.url });
}, () => originsFromEnv((k) => Deno.env.get(k))));
