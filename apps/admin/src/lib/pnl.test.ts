import { describe, expect, it } from 'vitest';
import * as shared from '../../../../packages/shared/src/finance/kpi';
import {
  type RevenueRow, aiCostBy, aiCostByUser, aiCostPerPayingUserByTier, dailyRevenueVsCosts, dayRange, kpis, pnlAlerts, renewalForecast, revenueTotals, validateCostEntry,
} from './pnl';
import * as p from './pnl';

describe('formulas match the shared finance library', () => {
  it('gives the same answers', () => {
    expect(p.grossMargin(100, 10, 5)).toBe(shared.grossMargin(100, 10, 5));
    expect(p.contributionMargin(85, 20)).toBe(shared.contributionMargin(85, 20));
    for (const [fixed, per] of [[100, 7], [100, 0], [0, 5], [99, 10]] as const) expect(p.breakEvenSubscribers(fixed, per)).toBe(shared.breakEvenSubscribers(fixed, per));
    for (const [spend, n] of [[50, 5], [50, 0]] as const) expect(p.cac(spend, n)).toBe(shared.cac(spend, n));
    for (const [a, c] of [[10, 0.1], [10, 0]] as const) expect(p.ltv(a, c)).toBe(shared.ltv(a, c));
    for (const [c, m] of [[10, 5], [10, 0]] as const) expect(p.paybackMonths(c, m)).toBe(shared.paybackMonths(c, m));
  });
});

const rev = (day: string, tier: string, gross: number, fees: number, refunds: number): RevenueRow => ({
  day, tier, gross_usd: gross, fees_usd: fees, refunds_usd: refunds, net_usd: gross - fees - refunds,
});

describe('revenueTotals', () => {
  it('sums gross, fees, refunds and net, and splits gross and net by tier', () => {
    const t = revenueTotals([rev('2026-12-01', 'pro', 100, 5, 0), rev('2026-12-02', 'basic', 50, 3, 10), rev('2026-12-02', 'pro', 20, 1, 0)]);
    expect(t).toMatchObject({ gross: 170, fees: 9, refunds: 10, net: 151 });
    expect(t.byTier.pro).toEqual({ gross: 120, net: 114 });
    expect(t.byTier.basic).toEqual({ gross: 50, net: 37 });
    expect(t.byTier.elite).toEqual({ gross: 0, net: 0 });
  });
});

describe('renewalForecast', () => {
  const prices = [
    { lookup_key: 'pro_monthly', tier: 'pro', interval: 'month', cents: 1999, variant: 'default' },
    { lookup_key: 'pro_annual', tier: 'pro', interval: 'year', cents: 11999, variant: 'default' },
  ];
  const now = new Date('2026-12-01T00:00:00Z');
  const row = (over: Partial<Parameters<typeof renewalForecast>[0][number]>) => ({
    tier: 'pro', status: 'active', price_key: 'pro_monthly', current_period_end: '2026-12-10T00:00:00Z', cancel_at_period_end: false, source: 'stripe', ...over,
  });
  it('adds the list price of each renewal inside the window', () => {
    expect(renewalForecast([row({}), row({ current_period_end: '2026-12-20T00:00:00Z' })], prices, now)).toEqual({ usd: 39.98, renewals: 2 });
  });
  it('counts an annual plan only when its renewal is inside the window', () => {
    expect(renewalForecast([row({ price_key: 'pro_annual', current_period_end: '2027-06-01T00:00:00Z' })], prices, now).renewals).toBe(0);
    expect(renewalForecast([row({ price_key: 'pro_annual' })], prices, now)).toEqual({ usd: 119.99, renewals: 1 });
  });
  it('leaves out ending, comped, past-due and out-of-window ones', () => {
    const rows = [row({ cancel_at_period_end: true }), row({ source: 'comp' }), row({ status: 'past_due' }), row({ current_period_end: '2027-02-01T00:00:00Z' }), row({ current_period_end: null }), row({ current_period_end: '2026-11-30T00:00:00Z' })];
    expect(renewalForecast(rows, prices, now)).toEqual({ usd: 0, renewals: 0 });
  });
});

describe('AI cost groupings', () => {
  const usage = [
    { day: '2026-12-01', role: 'planner', model: 'a', cost_usd: 1 },
    { day: '2026-12-01', role: 'qa', model: 'b', cost_usd: 0.25 },
    { day: '2026-12-02', role: 'planner', model: 'a', cost_usd: 2 },
  ];
  it('by model and by role, biggest first', () => {
    expect(aiCostBy(usage, 'model')).toEqual([{ key: 'a', cost: 3 }, { key: 'b', cost: 0.25 }]);
    expect(aiCostBy(usage, 'role')).toEqual([{ key: 'planner', cost: 3 }, { key: 'qa', cost: 0.25 }]);
  });
  it('by user, skipping calls with no user', () => {
    expect(aiCostByUser([{ user_id: 'u1', cost_usd: 1 }, { user_id: 'u2', cost_usd: 3 }, { user_id: 'u1', cost_usd: 1.5 }, { user_id: null, cost_usd: 9 }, { user_id: 'u3', cost_usd: null }]))
      .toEqual([{ userId: 'u2', cost: 3 }, { userId: 'u1', cost: 2.5 }, { userId: 'u3', cost: 0 }]);
  });
  it('per paying user by tier', () => {
    const costs = [{ userId: 'u1', cost: 2 }, { userId: 'u2', cost: 4 }, { userId: 'u3', cost: 9 }];
    const tiers = new Map([['u1', 'pro'], ['u2', 'pro'], ['u3', 'none']]);
    expect(aiCostPerPayingUserByTier(costs, tiers, { basic: 0, pro: 3, elite: 1 })).toEqual({ basic: null, pro: 2, elite: 0 });
  });
});

describe('dailyRevenueVsCosts', () => {
  it('adds the AI cost of the day to the day share of monthly costs', () => {
    const days = dayRange('2026-12-01', '2026-12-03');
    expect(days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    const out = dailyRevenueVsCosts(
      [rev('2026-12-02', 'pro', 40, 0, 0)],
      [{ day: '2026-12-02', role: 'planner', model: 'a', cost_usd: 1 }],
      [{ amount_usd: 31, recurrence: 'monthly', incurred_on: '2026-11-15' }],
      days,
    );
    expect(out).toEqual([
      { day: '2026-12-01', revenue: 0, costs: 1 },
      { day: '2026-12-02', revenue: 40, costs: 2 },
      { day: '2026-12-03', revenue: 0, costs: 1 },
    ]);
  });
});

describe('kpis', () => {
  const base = { net: 1000, aiCost: 100, paymentFees: 0, adSpend: 200, fixedMonthly: 300, paying: 50, mrrCents: 100_000, newPaying: 10, monthlyChurn: 0.1 };
  it('computes margins, result, ARPU, break-even, CAC, LTV, LTV/CAC and payback', () => {
    const k = kpis(base);
    expect(k.grossMargin).toBe(900);
    expect(k.grossMarginPct).toBeCloseTo(0.9);
    expect(k.contributionMargin).toBe(700);
    expect(k.result).toBe(400);
    expect(k.burn).toBe(0);
    expect(k.arpu).toBe(20);
    expect(k.contributionPerSub).toBe(18); // 20 - 100/50
    expect(k.breakEvenSubs).toBe(17); // 300 / 18 = 16.7
    expect(k.cac).toBe(20);
    expect(k.ltv).toBe(180);
    expect(k.ltvToCac).toBe(9);
    expect(k.paybackMonths).toBeCloseTo(20 / 18);
  });
  it('shows burn when the month loses money', () => {
    const k = kpis({ ...base, net: 100, adSpend: 0 });
    expect(k.result).toBe(-300);
    expect(k.burn).toBe(300);
  });
  it('gives null, not Infinity, when there is nothing to divide by', () => {
    const k = kpis({ ...base, paying: 0, mrrCents: 0, newPaying: 0, monthlyChurn: null, net: 0 });
    expect(k).toMatchObject({ arpu: 0, breakEvenSubs: null, cac: null, ltv: null, ltvToCac: null, paybackMonths: null, grossMarginPct: null });
  });
});

describe('pnlAlerts', () => {
  const quiet = { aiCostToday: 1, userMonth: [], adSpend24h: 0, adTrials24h: 0, webhookFailures24h: 0 };
  it('is silent when everything is normal', () => expect(pnlAlerts(quiet)).toEqual([]));
  it('flags daily AI cost over the limit', () => {
    expect(pnlAlerts({ ...quiet, aiCostToday: 25 }).map((a) => a.id)).toEqual(['ai-day']);
    expect(pnlAlerts({ ...quiet, aiCostToday: 20 })).toEqual([]);
  });
  it('flags a user whose AI cost is a big share of their plan price, without showing the whole id', () => {
    const a = pnlAlerts({ ...quiet, userMonth: [{ userId: 'abcdef12-0000-0000-0000-000000000000', cost: 6, tierPriceUsd: 19.99 }, { userId: 'u2', cost: 1, tierPriceUsd: 19.99 }, { userId: 'u3', cost: 50, tierPriceUsd: null }] });
    expect(a).toHaveLength(1);
    expect(a[0]!.message).toContain('abcdef12');
    expect(a[0]!.message).not.toContain('0000-0000');
  });
  it('flags ad spend with no trials in 24 hours', () => {
    expect(pnlAlerts({ ...quiet, adSpend24h: 30, adTrials24h: 0 }).map((a) => a.id)).toEqual(['ads-no-trials']);
    expect(pnlAlerts({ ...quiet, adSpend24h: 30, adTrials24h: 2 })).toEqual([]);
    expect(pnlAlerts({ ...quiet, adSpend24h: 0, adTrials24h: 0 })).toEqual([]);
  });
  it('flags webhook failures, and skips the check when it cannot be measured', () => {
    expect(pnlAlerts({ ...quiet, webhookFailures24h: 2 }).map((a) => a.id)).toEqual(['webhook']);
    expect(pnlAlerts({ ...quiet, webhookFailures24h: null })).toEqual([]);
  });
});

describe('validateCostEntry', () => {
  const ok = { category: 'Supabase', amount: '25,50', recurrence: 'monthly', incurredOn: '2026-12-01', note: ' Pro plan ' };
  it('accepts a good entry and tidies it', () => {
    expect(validateCostEntry(ok)).toEqual({ ok: true, value: { category: 'supabase', amountUsd: 25.5, recurrence: 'monthly', incurredOn: '2026-12-01', note: 'Pro plan' } });
  });
  it('rejects bad input with plain text', () => {
    expect(validateCostEntry({ ...ok, category: 'lunch' })).toMatchObject({ ok: false, error: 'Pick a category.' });
    expect(validateCostEntry({ ...ok, amount: '0' })).toMatchObject({ ok: false });
    expect(validateCostEntry({ ...ok, amount: 'abc' })).toMatchObject({ ok: false });
    expect(validateCostEntry({ ...ok, recurrence: 'weekly' })).toMatchObject({ ok: false });
    expect(validateCostEntry({ ...ok, incurredOn: '01/12/2026' })).toMatchObject({ ok: false });
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('plan prices are read in USD only', () => {
  it('priceRows() filters currency = usd (plan_prices has a row per currency)', () => {
    const src = readFileSync(join(__dirname, 'data.ts'), 'utf8');
    expect(src).toMatch(/from\('plan_prices'\)\.select\([^)]*\)\.eq\('currency', 'usd'\)/);
  });
});

import { revenueByCurrency } from './pnl';

describe('revenueByCurrency', () => {
  const row = (currency: string | undefined, gross_usd: number, fees_usd: number, refunds_usd: number, gross_local?: number, refunds_local?: number): RevenueRow => ({
    day: '2026-12-01', tier: 'pro', gross_usd, fees_usd, refunds_usd, net_usd: gross_usd - fees_usd - refunds_usd, currency, gross_local, refunds_local,
  });
  it('shows what was paid in each currency and adds the settled USD into one total', () => {
    const r = revenueByCurrency([row('usd', 100, 5, 0, 100, 0), row('eur', 54.5, 2, 21.8, 50, 20), row('eur', 21.8, 1, 0, 20, 0)]);
    expect(r.byCurrency).toEqual([
      { currency: 'usd', gross: 100, refunds: 0, grossUsd: 100, feesUsd: 5, refundsUsd: 0, netUsd: 95 },
      { currency: 'eur', gross: 70, refunds: 20, grossUsd: 76.3, feesUsd: 3, refundsUsd: 21.8, netUsd: 51.5 },
    ]);
    expect(r.totalUsd).toEqual({ gross: 176.3, fees: 8, refunds: 21.8, net: 146.5 });
  });
  it('treats rows without a currency as USD paid in USD', () => {
    const r = revenueByCurrency([row(undefined, 40, 1, 4)]);
    expect(r.byCurrency).toEqual([{ currency: 'usd', gross: 40, refunds: 4, grossUsd: 40, feesUsd: 1, refundsUsd: 4, netUsd: 35 }]);
  });
  it('is empty with no revenue', () => expect(revenueByCurrency([]).totalUsd).toEqual({ gross: 0, fees: 0, refunds: 0, net: 0 }));
});

describe('new vs renewals, MRR trend and webhook failures (E-35)', () => {
  const row = (gross: number, fresh?: number): RevenueRow => ({ day: '2026-12-01', tier: 'pro', gross_usd: gross, fees_usd: 0, refunds_usd: 0, net_usd: gross, new_gross_usd: fresh });
  it('splits gross into new and renewals; rows without the column count as renewals', () => {
    expect(p.newVsRenewals([row(100, 40), row(50), row(10, 99)])).toEqual({ new: 50, renewals: 110, newShare: 50 / 160 });
    expect(p.newVsRenewals([])).toEqual({ new: 0, renewals: 0, newShare: null });
  });
  it('sums MRR per day over the tiers, oldest first', () => {
    expect(p.mrrTrend([
      { day: '2026-12-02', tier: 'pro', subs: 2, mrr_cents: 4000 },
      { day: '2026-12-01', tier: 'pro', subs: 1, mrr_cents: 1999 },
      { day: '2026-12-01', tier: 'basic', subs: 1, mrr_cents: 999 },
    ])).toEqual([{ day: '2026-12-01', mrr: 29.98, subs: 2 }, { day: '2026-12-02', mrr: 40, subs: 2 }]);
  });
  it('counts only unresolved failures from the last 24 hours, and the alert uses it', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const rows = [
      { event_id: 'a', last_failed_at: '2026-12-09T08:00:00Z', resolved_at: null },
      { event_id: 'b', last_failed_at: '2026-12-09T09:00:00Z', resolved_at: '2026-12-09T10:00:00Z' },
      { event_id: 'c', last_failed_at: '2026-12-07T09:00:00Z', resolved_at: null },
    ];
    expect(p.openWebhookFailures(rows, now)).toBe(1);
    const alerts = pnlAlerts({ aiCostToday: 0, userMonth: [], adSpend24h: 0, adTrials24h: 0, webhookFailures24h: 1 });
    expect(alerts.map((a) => a.id)).toContain('webhook');
  });
});
