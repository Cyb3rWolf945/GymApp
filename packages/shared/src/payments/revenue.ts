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
    const row = rows.get(key) ?? { day, tier, currency, gross_usd: 0, fees_usd: 0, refunds_usd: 0, gross_local: 0, refunds_local: 0 };
    if (isCharge) {
      row.gross_usd += t.amount / 100;
      row.gross_local += local;
    } else {
      row.refunds_usd += Math.abs(t.amount) / 100;
      row.refunds_local += local;
    }
    row.fees_usd += t.fee / 100;
    rows.set(key, row);
  }
  return [...rows.values()].map((r) => ({ ...r, gross_usd: round2(r.gross_usd), fees_usd: round2(r.fees_usd), refunds_usd: round2(r.refunds_usd), gross_local: round2(r.gross_local), refunds_local: round2(r.refunds_local) }))
    .sort((a, b) => a.day.localeCompare(b.day) || a.tier.localeCompare(b.tier) || a.currency.localeCompare(b.currency));
}
const round2 = (n: number) => Math.round(n * 100) / 100;
