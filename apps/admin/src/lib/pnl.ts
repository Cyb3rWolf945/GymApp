// P&L maths for the Costs & revenue screen (E-35). Pure, so the numbers are unit-tested.
// The KPI formulas are copies of packages/shared/src/finance/kpi.ts (the admin app does not import the shared package);
// pnl.test.ts checks both give the same answers. All money here is USD unless a name says cents.

import { type CostEntry, otherCosts } from './kpis';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const grossMargin = (netRevenue: number, aiCost: number, paymentFees: number) => netRevenue - aiCost - paymentFees;
export const contributionMargin = (gross: number, adSpend: number) => gross - adSpend;
export const breakEvenSubscribers = (fixedMonthly: number, contributionPerSub: number) =>
  contributionPerSub <= 0 ? Infinity : Math.ceil(fixedMonthly / contributionPerSub);
export const cac = (adSpend: number, newPaying: number) => (newPaying <= 0 ? Infinity : adSpend / newPaying);
export const ltv = (arpuMonthly: number, monthlyChurn: number) => (monthlyChurn <= 0 ? Infinity : arpuMonthly / monthlyChurn);
export const paybackMonths = (cacValue: number, contributionPerSubMonthly: number) =>
  contributionPerSubMonthly <= 0 ? Infinity : cacValue / contributionPerSubMonthly;

/** Finite numbers only for display: "–" for Infinity or NaN. */
export const finite = (n: number | null): number | null => (n === null || !Number.isFinite(n) ? null : n);

export const TIERS = ['basic', 'pro', 'elite'] as const;
export type Tier = (typeof TIERS)[number];

// ---------- revenue

export interface RevenueRow {
  day: string;
  tier: string;
  gross_usd: number;
  fees_usd: number;
  refunds_usd: number;
  net_usd: number;
  /** What the customer paid in ('usd' | 'eur'), and the same charges and refunds in that currency. Missing = USD. */
  currency?: string;
  gross_local?: number;
  refunds_local?: number;
  /** Part of `gross_usd` from the first charge of a subscription (missing = 0). */
  new_gross_usd?: number;
}

export interface CurrencyRevenue {
  currency: 'usd' | 'eur';
  /** In the currency the customer paid in. */
  gross: number;
  refunds: number;
  /** Settled in USD (Stripe's own conversion): the numbers that add up to the reporting total. */
  grossUsd: number;
  feesUsd: number;
  refundsUsd: number;
  netUsd: number;
}

/**
 * Revenue per currency (as paid), each with its settled USD figures, and the total in one reporting currency (USD, summed from
 * Stripe's settled amounts, never from our own exchange rates). A row without a currency is USD paid in USD.
 */
export function revenueByCurrency(rows: readonly RevenueRow[]): { byCurrency: CurrencyRevenue[]; totalUsd: { gross: number; fees: number; refunds: number; net: number } } {
  const m = new Map<'usd' | 'eur', CurrencyRevenue>();
  for (const r of rows) {
    const currency = r.currency === 'eur' ? 'eur' : 'usd';
    const c = m.get(currency) ?? { currency, gross: 0, refunds: 0, grossUsd: 0, feesUsd: 0, refundsUsd: 0, netUsd: 0 };
    c.gross += Number(r.gross_local ?? r.gross_usd);
    c.refunds += Number(r.refunds_local ?? r.refunds_usd);
    c.grossUsd += Number(r.gross_usd);
    c.feesUsd += Number(r.fees_usd);
    c.refundsUsd += Number(r.refunds_usd);
    c.netUsd += Number(r.net_usd);
    m.set(currency, c);
  }
  const byCurrency = (['usd', 'eur'] as const).flatMap((k) => m.get(k) ?? []).map((c) => ({
    ...c, gross: r2(c.gross), refunds: r2(c.refunds), grossUsd: r2(c.grossUsd), feesUsd: r2(c.feesUsd), refundsUsd: r2(c.refundsUsd), netUsd: r2(c.netUsd),
  }));
  const sumOf = (k: 'grossUsd' | 'feesUsd' | 'refundsUsd' | 'netUsd') => r2(byCurrency.reduce((n, c) => n + c[k], 0));
  return { byCurrency, totalUsd: { gross: sumOf('grossUsd'), fees: sumOf('feesUsd'), refunds: sumOf('refundsUsd'), net: sumOf('netUsd') } };
}

export interface RevenueTotals {
  gross: number;
  fees: number;
  refunds: number;
  net: number;
  byTier: Record<Tier, { gross: number; net: number }>;
}

export function revenueTotals(rows: readonly RevenueRow[]): RevenueTotals {
  const byTier = Object.fromEntries(TIERS.map((t) => [t, { gross: 0, net: 0 }])) as RevenueTotals['byTier'];
  let gross = 0, fees = 0, refunds = 0, net = 0;
  for (const r of rows) {
    gross += Number(r.gross_usd);
    fees += Number(r.fees_usd);
    refunds += Number(r.refunds_usd);
    net += Number(r.net_usd);
    if ((TIERS as readonly string[]).includes(r.tier)) {
      byTier[r.tier as Tier].gross += Number(r.gross_usd);
      byTier[r.tier as Tier].net += Number(r.net_usd);
    }
  }
  return { gross: r2(gross), fees: r2(fees), refunds: r2(refunds), net: r2(net), byTier };
}

/** Gross revenue split into first charges of a subscription (new) and everything else (renewals), USD. */
export function newVsRenewals(rows: readonly RevenueRow[]): { new: number; renewals: number; newShare: number | null } {
  let gross = 0, fresh = 0;
  for (const r of rows) {
    gross += Number(r.gross_usd);
    fresh += Math.min(Number(r.new_gross_usd ?? 0), Number(r.gross_usd));
  }
  return { new: r2(fresh), renewals: r2(gross - fresh), newShare: gross > 0 ? fresh / gross : null };
}

export interface MrrSnapshotRow {
  day: string;
  tier: string;
  subs: number;
  mrr_cents: number;
}
export interface MrrPoint {
  day: string;
  /** USD. */
  mrr: number;
  subs: number;
}

/** MRR per day (all paid tiers summed), oldest first, for the trend chart. Days without a snapshot are left out. */
export function mrrTrend(rows: readonly MrrSnapshotRow[]): MrrPoint[] {
  const byDay = new Map<string, { cents: number; subs: number }>();
  for (const r of rows) {
    const d = byDay.get(r.day) ?? { cents: 0, subs: 0 };
    d.cents += Number(r.mrr_cents);
    d.subs += Number(r.subs);
    byDay.set(r.day, d);
  }
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, d]) => ({ day, mrr: r2(d.cents / 100), subs: d.subs }));
}

export interface WebhookFailureRow {
  event_id: string;
  last_failed_at: string;
  resolved_at: string | null;
}
/** Events that failed in the last 24 h and have not been processed since (a retry that worked closes the failure). */
export function openWebhookFailures(rows: readonly WebhookFailureRow[], now = new Date()): number {
  const since = now.getTime() - 86_400_000;
  return rows.filter((r) => r.resolved_at === null && new Date(r.last_failed_at).getTime() >= since).length;
}

export interface RenewalRow {
  tier: string;
  status: string;
  price_key: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  source?: string | null;
}
export interface PriceRow {
  lookup_key: string;
  tier: string;
  interval: string;
  cents: number;
  variant: string;
}

/**
 * Money expected from renewals in the next `days` days, from each active subscription's period end at list price.
 * Subscriptions set to cancel, comped ones (no Stripe payment) and past-due ones are left out. An annual plan only
 * counts when its single renewal falls inside the window. Coupons and A/B prices are not reflected.
 */
export function renewalForecast(rows: readonly RenewalRow[], prices: readonly PriceRow[], now = new Date(), days = 30): { usd: number; renewals: number } {
  const end = now.getTime() + days * 86_400_000;
  let cents = 0;
  let renewals = 0;
  for (const r of rows) {
    if (r.status !== 'active' || r.cancel_at_period_end || !r.current_period_end) continue;
    if (r.source && r.source !== 'stripe') continue;
    const at = new Date(r.current_period_end).getTime();
    if (!(at >= now.getTime() && at <= end)) continue;
    const matches = prices.filter((p) => p.lookup_key === (r.price_key ?? `${r.tier}_monthly`));
    const price = matches.find((p) => p.variant === 'default') ?? matches[0];
    if (!price) continue;
    cents += price.cents;
    renewals += 1;
  }
  return { usd: r2(cents / 100), renewals };
}

// ---------- costs

export interface AiUsage {
  day: string;
  role: string;
  model: string;
  cost_usd: number;
}

/** AI cost summed by a key (model or role), biggest first. */
export function aiCostBy(rows: readonly AiUsage[], key: 'model' | 'role'): { key: string; cost: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r[key], (m.get(r[key]) ?? 0) + Number(r.cost_usd));
  return [...m.entries()].map(([k, cost]) => ({ key: k, cost: r2(cost) })).sort((a, b) => b.cost - a.cost || a.key.localeCompare(b.key));
}

export interface UserAiCost {
  user_id: string | null;
  cost_usd: number | null;
}
/** AI cost per user (calls without a user, such as a deleted account, are left out), biggest first. */
export function aiCostByUser(rows: readonly UserAiCost[]): { userId: string; cost: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) if (r.user_id) m.set(r.user_id, (m.get(r.user_id) ?? 0) + Number(r.cost_usd ?? 0));
  return [...m.entries()].map(([userId, cost]) => ({ userId, cost: Math.round(cost * 10_000) / 10_000 })).sort((a, b) => b.cost - a.cost || a.userId.localeCompare(b.userId));
}

/** Average AI cost per paying user, by tier. Null for a tier with no paying users. */
export function aiCostPerPayingUserByTier(
  userCosts: readonly { userId: string; cost: number }[],
  tierOf: ReadonlyMap<string, string>,
  payingByTier: Record<Tier, number>,
): Record<Tier, number | null> {
  const total: Record<Tier, number> = { basic: 0, pro: 0, elite: 0 };
  for (const u of userCosts) {
    const t = tierOf.get(u.userId);
    if ((TIERS as readonly string[]).includes(t ?? '')) total[t as Tier] += u.cost;
  }
  return Object.fromEntries(TIERS.map((t) => [t, payingByTier[t] > 0 ? Math.round((total[t] / payingByTier[t]) * 10_000) / 10_000 : null])) as Record<Tier, number | null>;
}

export interface DayPoint {
  day: string;
  revenue: number;
  costs: number;
}
/** Net revenue vs costs per day: AI cost of the day plus the day's share of the other costs. */
export function dailyRevenueVsCosts(revenue: readonly RevenueRow[], ai: readonly AiUsage[], entries: readonly CostEntry[], days: readonly string[]): DayPoint[] {
  const rev = new Map<string, number>();
  for (const r of revenue) rev.set(r.day, (rev.get(r.day) ?? 0) + Number(r.net_usd));
  const cost = new Map<string, number>();
  for (const r of ai) cost.set(r.day, (cost.get(r.day) ?? 0) + Number(r.cost_usd));
  return days.map((day) => ({
    day,
    revenue: r2(rev.get(day) ?? 0),
    costs: r2((cost.get(day) ?? 0) + otherCosts(entries, new Date(`${day}T12:00:00Z`)).today),
  }));
}

/** Every date from `from` to `to`, inclusive, as YYYY-MM-DD. */
export function dayRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

// ---------- KPIs

export interface KpiInput {
  net: number;
  aiCost: number;
  paymentFees: number;
  adSpend: number;
  /** Fixed monthly costs (cost entries), USD. */
  fixedMonthly: number;
  /** Paying subscribers and their MRR in cents (from `subscriptions()`). */
  paying: number;
  mrrCents: number;
  /** Subscribers who started paying in the period, and the monthly churn rate (0..1) or null when unknown. */
  newPaying: number;
  monthlyChurn: number | null;
}
export interface Kpis {
  grossMargin: number;
  grossMarginPct: number | null;
  contributionMargin: number;
  /** Net revenue minus every cost, fixed costs included (a month's result). */
  result: number;
  /** Money out beyond what comes in, per month (0 when profitable). */
  burn: number;
  arpu: number;
  /** Contribution per paying subscriber per month (ARPU minus the average AI cost and fee per subscriber). */
  contributionPerSub: number;
  breakEvenSubs: number | null;
  cac: number | null;
  ltv: number | null;
  ltvToCac: number | null;
  paybackMonths: number | null;
}

/** All KPIs for one period (use 30 days so `net`, costs and `fixedMonthly` cover the same span). */
export function kpis(i: KpiInput): Kpis {
  const gross = grossMargin(i.net, i.aiCost, i.paymentFees);
  const contribution = contributionMargin(gross, i.adSpend);
  const result = contribution - i.fixedMonthly;
  const arpu = i.paying > 0 ? i.mrrCents / 100 / i.paying : 0;
  const variablePerSub = i.paying > 0 ? (i.aiCost + i.paymentFees) / i.paying : 0;
  const perSub = arpu - variablePerSub;
  const cacV = cac(i.adSpend, i.newPaying);
  const ltvV = i.monthlyChurn === null ? Infinity : ltv(perSub, i.monthlyChurn);
  return {
    grossMargin: r2(gross),
    grossMarginPct: i.net > 0 ? gross / i.net : null,
    contributionMargin: r2(contribution),
    result: r2(result),
    burn: result < 0 ? r2(-result) : 0,
    arpu: r2(arpu),
    contributionPerSub: r2(perSub),
    breakEvenSubs: finite(breakEvenSubscribers(i.fixedMonthly, perSub)),
    cac: finite(cacV),
    ltv: finite(ltvV),
    ltvToCac: finite(Number.isFinite(cacV) && Number.isFinite(ltvV) && cacV > 0 ? ltvV / cacV : Infinity),
    paybackMonths: finite(paybackMonths(cacV, perSub)),
  };
}

// ---------- alerts

export interface Thresholds {
  /** Daily AI cost above this (USD) raises an alert. */
  dailyAiCostUsd: number;
  /** A user's AI cost this month above this share of their tier's monthly price raises an alert. */
  userAiCostShare: number;
  /** Ad spend over this many USD in 24 h with 0 trials raises an alert. */
  adSpendNoTrialsUsd: number;
}
export const DEFAULT_THRESHOLDS: Thresholds = { dailyAiCostUsd: 20, userAiCostShare: 0.3, adSpendNoTrialsUsd: 0 };

export interface Alert {
  id: string;
  message: string;
}
export interface AlertInput {
  aiCostToday: number;
  /** AI cost this month per user, with the tier's monthly price in USD (null for users without a paid tier). */
  userMonth: readonly { userId: string; cost: number; tierPriceUsd: number | null }[];
  adSpend24h: number;
  adTrials24h: number;
  /** Stripe events that failed to process in the last 24 h (null when it cannot be measured yet). */
  webhookFailures24h: number | null;
}

export function pnlAlerts(i: AlertInput, t: Thresholds = DEFAULT_THRESHOLDS): Alert[] {
  const out: Alert[] = [];
  if (i.aiCostToday > t.dailyAiCostUsd) out.push({ id: 'ai-day', message: `AI cost today is $${r2(i.aiCostToday)}, above the $${t.dailyAiCostUsd} daily limit.` });
  for (const u of i.userMonth) {
    if (u.tierPriceUsd && u.tierPriceUsd > 0 && u.cost > u.tierPriceUsd * t.userAiCostShare) {
      out.push({ id: `ai-user-${u.userId}`, message: `User ${u.userId.slice(0, 8)} cost $${r2(u.cost)} in AI this month, ${Math.round((u.cost / u.tierPriceUsd) * 100)}% of their plan price.` });
    }
  }
  if (i.adSpend24h > t.adSpendNoTrialsUsd && i.adTrials24h === 0 && i.adSpend24h > 0) {
    out.push({ id: 'ads-no-trials', message: `$${r2(i.adSpend24h)} of ad spend in the last 24 hours and no trials.` });
  }
  if (i.webhookFailures24h !== null && i.webhookFailures24h > 0) {
    out.push({ id: 'webhook', message: `${i.webhookFailures24h} Stripe webhook event(s) failed in the last 24 hours.` });
  }
  return out;
}

// ---------- cost entry form

export const COST_CATEGORIES = ['supabase', 'vercel', 'expo', 'domain', 'store_fees', 'dev_agents', 'other'] as const;

export type CostEntryInput = { category: string; amountUsd: number; recurrence: 'once' | 'monthly'; incurredOn: string; note: string | null };

/** Validates the "add cost" form. Plain error text for the admin. */
export function validateCostEntry(raw: { category: string; amount: string; recurrence: string; incurredOn: string; note: string }): { ok: true; value: CostEntryInput } | { ok: false; error: string } {
  const category = raw.category.trim().toLowerCase();
  if (!(COST_CATEGORIES as readonly string[]).includes(category)) return { ok: false, error: 'Pick a category.' };
  const amount = Number(raw.amount.replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) return { ok: false, error: 'Enter an amount above 0 in USD.' };
  if (raw.recurrence !== 'once' && raw.recurrence !== 'monthly') return { ok: false, error: 'Pick once or monthly.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.incurredOn) || Number.isNaN(Date.parse(raw.incurredOn))) return { ok: false, error: 'Enter a valid date.' };
  const note = raw.note.trim().slice(0, 200);
  return { ok: true, value: { category, amountUsd: Math.round(amount * 100) / 100, recurrence: raw.recurrence, incurredOn: raw.incurredOn, note: note || null } };
}
