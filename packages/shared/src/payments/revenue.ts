import type { Tier } from './pricing.ts';

export interface BalanceTransaction {
  type: string;
  /** Cents, signed: charges positive, refunds negative. */
  amount: number;
  /** Stripe's fee in cents. */
  fee: number;
  created: number;
  /** Customer the money belongs to, resolved by the caller (expanded charge). */
  customer: string | null;
  /** Currency the customer paid in (the charge or refund `currency`). Missing = the balance currency, USD. */
  currency?: string | null;
  /** The charge or refund amount in that currency, cents (unsigned). Missing = `amount`. */
  sourceAmount?: number | null;
  /** The invoice's billing reason for a charge ('subscription_create' = the first charge of a subscription, 'subscription_cycle' = a renewal). */
  billingReason?: string | null;
}
export interface RevenueRow {
  day: string;
  tier: Tier;
  /** What the customer paid in: 'usd' or 'eur'. */
  currency: 'usd' | 'eur';
  /** Settled amounts: what Stripe credited to the (USD) balance, converted by Stripe at the day's rate. */
  gross_usd: number;
  fees_usd: number;
  refunds_usd: number;
  /** The same charges and refunds in the currency the customer paid in. */
  gross_local: number;
  refunds_local: number;
  /** Part of `gross_usd` that came from the first charge of a subscription; the rest are renewals and other charges. */
  new_gross_usd: number;
}

/**
 * Per day, tier and currency: gross (charges), fees, refunds. Net = gross - fees - refunds, derived by readers.
 * `*_usd` are the settled amounts from the balance transaction (Stripe's conversion, the same one that pays out); `*_local` are in the
 * currency the customer paid in. Assumes the Stripe balance currency is USD. A currency we do not sell in counts as USD.
 */
export function aggregateRevenue(txs: readonly BalanceTransaction[], tierOfCustomer: (customer: string | null) => Tier): RevenueRow[] {
  const rows = new Map<string, RevenueRow>();
  for (const t of txs) {
    const isCharge = t.type === 'charge' || t.type === 'payment';
    const isRefund = t.type === 'refund' || t.type === 'payment_refund';
    if (!isCharge && !isRefund) continue;
    const day = new Date(t.created * 1000).toISOString().slice(0, 10);
    const tier = tierOfCustomer(t.customer);
    const currency = t.currency?.toLowerCase() === 'eur' ? 'eur' : 'usd';
    const local = Math.abs(t.sourceAmount ?? t.amount) / 100;
    const key = `${day}|${tier}|${currency}`;
    const row = rows.get(key) ?? { day, tier, currency, gross_usd: 0, fees_usd: 0, refunds_usd: 0, gross_local: 0, refunds_local: 0, new_gross_usd: 0 };
    if (isCharge) {
      row.gross_usd += t.amount / 100;
      row.gross_local += local;
      if (t.billingReason === 'subscription_create') row.new_gross_usd += t.amount / 100;
    } else {
      row.refunds_usd += Math.abs(t.amount) / 100;
      row.refunds_local += local;
    }
    row.fees_usd += t.fee / 100;
    rows.set(key, row);
  }
  return [...rows.values()].map((r) => ({ ...r, gross_usd: round2(r.gross_usd), fees_usd: round2(r.fees_usd), refunds_usd: round2(r.refunds_usd), gross_local: round2(r.gross_local), refunds_local: round2(r.refunds_local), new_gross_usd: round2(r.new_gross_usd) }))
    .sort((a, b) => a.day.localeCompare(b.day) || a.tier.localeCompare(b.tier) || a.currency.localeCompare(b.currency));
}
const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- MRR snapshot

export interface MrrEntitlement {
  tier: string;
  status: string;
  price_key: string | null;
}
export interface MrrPrice {
  lookup_key: string;
  interval: string;
  cents: number;
  variant: string;
}
export interface MrrRow {
  tier: 'basic' | 'pro' | 'elite';
  subs: number;
  mrr_cents: number;
}

/**
 * Paying subscribers and monthly recurring revenue per tier, in USD cents: active and past-due (in their grace period) subscribers
 * at the list price of their plan, annual plans divided by 12. A row without a price key counts at the tier's monthly price.
 * Trials do not count. Coupons and A/B variants are not reflected (the default variant is used). One row per paid tier.
 */
export function mrrSnapshot(entitlements: readonly MrrEntitlement[], prices: readonly MrrPrice[]): MrrRow[] {
  const tiers = ['basic', 'pro', 'elite'] as const;
  const out = tiers.map((tier) => ({ tier, subs: 0, mrr_cents: 0 }));
  for (const e of entitlements) {
    const row = out.find((r) => r.tier === e.tier);
    if (!row || (e.status !== 'active' && e.status !== 'past_due')) continue;
    const key = e.price_key ?? `${e.tier}_monthly`;
    const matches = prices.filter((p) => p.lookup_key === key);
    const price = matches.find((p) => p.variant === 'default') ?? matches[0];
    row.subs += 1;
    row.mrr_cents += price ? (price.interval === 'year' ? price.cents / 12 : price.cents) : 0;
  }
  return out.map((r) => ({ ...r, mrr_cents: Math.round(r.mrr_cents) }));
}
