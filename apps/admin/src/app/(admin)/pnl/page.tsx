import type { ReactNode } from 'react';
import { PageHeader, Table } from '@/components/page';
import { BarGroups, TrendLine } from '@/components/chart';
import { Card, CardTitle, CardValue } from '@/components/ui/card';
import {
  AI_USER_ROWS_CAP, adInsights, aiUsageRows, aiUserCosts, costEntryRows, entitlementTiers, mrrDailyRows, priceRows, renewalRows, revenueRows, subscriptionRows, trialEvents, webhookFailureRows,
} from '@/lib/data';
import { monthlyChurn, otherCosts, subscriptions } from '@/lib/kpis';
import { pct, sum, usd } from '@/lib/metrics';
import {
  COST_CATEGORIES, TIERS, aiCostBy, aiCostByUser, aiCostPerPayingUserByTier, dailyRevenueVsCosts, dayRange, finite, kpis, mrrTrend, newVsRenewals, openWebhookFailures, pnlAlerts, renewalForecast, revenueByCurrency, revenueTotals,
} from '@/lib/pnl';
import { requireAdmin } from '@/lib/session';
import { addCostEntry, deleteCostEntry } from './actions';

const DAYS = 30;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const money = (n: number | null) => (n === null ? '–' : usd(n));
const cents = (c: number) => usd(c / 100);

export default async function PnlPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const now = new Date();
  const today = dayKey(now);
  const from = dayKey(new Date(now.getTime() - (DAYS - 1) * 86_400_000));

  const [revenue, ai, userCostRows, entries, subs, prices, renewals, ads, ads24, events, tiers, mrrRows, webhookFailures] = await Promise.all([
    revenueRows(DAYS), aiUsageRows(DAYS), aiUserCosts(DAYS), costEntryRows(), subscriptionRows(), priceRows(), renewalRows(), adInsights(DAYS), adInsights(1),
    trialEvents(DAYS), entitlementTiers(), mrrDailyRows(90), webhookFailureRows(7),
  ]);

  const rev = revenueTotals(revenue);
  const split = newVsRenewals(revenue);
  const mrrPoints = mrrTrend(mrrRows).map((p) => ({ day: p.day.slice(5), MRR: p.mrr }));
  const perCurrency = revenueByCurrency(revenue);
  const symbol = { usd: '$', eur: '€' } as const;
  const inCurrency = (n: number, c: 'usd' | 'eur') => `${symbol[c]}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const s = subscriptions(subs, prices);
  const churn = monthlyChurn(subs, now);
  const forecast = renewalForecast(renewals, prices, now, 30);
  const aiCost = sum(ai.map((r) => Number(r.cost_usd)));
  const adSpend = sum(ads.map((a) => Number(a.spend ?? 0)));
  const fixed = otherCosts(entries.map((e) => ({ amount_usd: e.amount_usd, recurrence: e.recurrence, incurred_on: e.incurred_on })), now);
  const newPaying = new Set(events.filter((e) => e.name === 'purchase' && e.user_id).map((e) => e.user_id)).size;
  const k = kpis({ net: rev.net, aiCost, paymentFees: rev.fees, adSpend, fixedMonthly: fixed.month, paying: s.paying, mrrCents: s.mrrCents, newPaying, monthlyChurn: churn.rate });

  const tierOf = new Map(tiers.filter((t) => t.status === 'active' || t.status === 'past_due').map((t) => [t.user_id, t.tier]));
  const byUser = aiCostByUser(userCostRows);
  const payingByTier = { basic: s.byTier.basic.subs, pro: s.byTier.pro.subs, elite: s.byTier.elite.subs };
  const aiPerPaying = aiCostPerPayingUserByTier(byUser, tierOf, payingByTier);
  const priceUsd = (tier: string) => {
    const p = prices.find((x) => x.lookup_key === `${tier}_monthly` && x.variant === 'default');
    return p ? p.cents / 100 : null;
  };

  const alerts = pnlAlerts({
    aiCostToday: sum(ai.filter((r) => r.day === today).map((r) => Number(r.cost_usd))),
    userMonth: byUser.slice(0, 50).map((u) => ({ userId: u.userId, cost: u.cost, tierPriceUsd: tierOf.has(u.userId) ? priceUsd(tierOf.get(u.userId)!) : null })),
    adSpend24h: sum(ads24.map((a) => Number(a.spend ?? 0))),
    adTrials24h: sum(ads24.map((a) => Number(a.trials ?? 0))),
    webhookFailures24h: openWebhookFailures(webhookFailures, now),
  });

  const chart = dailyRevenueVsCosts(revenue, ai, entries, dayRange(from, today)).map((d) => ({ day: d.day.slice(5), Revenue: d.revenue, Costs: d.costs }));

  const tile = (title: string, value: string, note?: string): ReactNode => (
    <Card key={title}>
      <CardTitle>{title}</CardTitle>
      <CardValue>{value}</CardValue>
      {note ? <p className="mt-1 text-xs text-neutral-500">{note}</p> : null}
    </Card>
  );
  const grid = 'mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4';
  const h2 = 'mb-3 text-sm font-medium text-neutral-400';
  const adNote = adSpend === 0 ? 'no ad data yet' : undefined;

  return (
    <>
      <PageHeader title="Costs & revenue">
        Last {DAYS} days. Revenue comes from Stripe balance transactions; MRR and the forecast use list prices (no coupons).
      </PageHeader>

      {sp.done ? <p role="status" className="mb-4 rounded-lg border border-emerald-900 bg-emerald-950 px-4 py-2 text-sm text-emerald-300">{sp.done}</p> : null}
      {sp.error ? <p role="alert" className="mb-4 rounded-lg border border-red-900 bg-red-950 px-4 py-2 text-sm text-red-300">{sp.error}</p> : null}

      <section aria-label="Alerts" className="mb-6">
        <h2 className={h2}>Alerts</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-neutral-500">Nothing needs attention.</p>
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => <li key={a.id} className="rounded-lg border border-amber-900 bg-amber-950 px-4 py-2 text-sm text-amber-200">{a.message}</li>)}
          </ul>
        )}
      </section>

      <h2 className={h2}>Revenue</h2>
      <div className={grid}>
        {tile('Gross', usd(rev.gross))}
        {tile('Refunds', usd(rev.refunds))}
        {tile('Stripe fees', usd(rev.fees))}
        {tile('Net', usd(rev.net), 'VAT is not split out yet')}
        {tile('MRR', cents(s.mrrCents), `${s.paying} paying`)}
        {tile('ARR', cents(s.mrrCents * 12), 'MRR × 12')}
        {tile('Next 30 days', usd(forecast.usd), `${forecast.renewals} renewals from period ends`)}
        {tile('Churn this month', pct(churn.rate), `${churn.churned} ended`)}
        {tile('New revenue', usd(split.new), split.newShare === null ? 'first charges, gross' : `${pct(split.newShare)} of gross, first charges`)}
        {tile('Renewals', usd(split.renewals), 'gross, renewals and other charges')}
      </div>
      <h2 className={h2}>Revenue by currency</h2>
      <div className="mb-2">
        <Table
          head={['Paid in', 'Gross', 'Refunds', 'Gross (USD)', 'Fees (USD)', 'Refunds (USD)', 'Net (USD)']}
          rows={[
            ...perCurrency.byCurrency.map((c) => [c.currency.toUpperCase(), inCurrency(c.gross, c.currency), inCurrency(c.refunds, c.currency), usd(c.grossUsd), usd(c.feesUsd), usd(c.refundsUsd), usd(c.netUsd)]),
            ...(perCurrency.byCurrency.length > 1
              ? [[<strong key="t">Total (USD)</strong>, '', '', usd(perCurrency.totalUsd.gross), usd(perCurrency.totalUsd.fees), usd(perCurrency.totalUsd.refunds), <strong key="n">{usd(perCurrency.totalUsd.net)}</strong>]]
              : []),
          ]}
        />
      </div>
      <p className="mb-6 text-xs text-neutral-600">The USD columns are what Stripe settled (its own conversion at the day's rate), so the total adds up to the payouts. No exchange rate of ours is used.</p>
      <div className="mb-6">
        <Table
          head={['Tier', 'Paying', 'MRR', 'Gross, 30 days', 'Net, 30 days', 'AI cost per paying user']}
          rows={TIERS.map((t) => [t, s.byTier[t].subs, cents(s.byTier[t].mrrCents), usd(rev.byTier[t].gross), usd(rev.byTier[t].net), aiPerPaying[t] === null ? '–' : `$${aiPerPaying[t]!.toFixed(4)}`])}
        />
      </div>

      <h2 className={h2}>Costs</h2>
      <div className={grid}>
        {tile('AI', usd(aiCost), 'from the call log')}
        {tile('Payment fees', usd(rev.fees))}
        {tile('Ad spend', usd(adSpend), adNote)}
        {tile('Fixed, this month', usd(fixed.month), `${entries.length} entries`)}
      </div>

      <h2 className={h2}>KPIs</h2>
      <div className={grid}>
        {tile('Gross margin', money(k.grossMargin), k.grossMarginPct === null ? undefined : `${pct(k.grossMarginPct)} of net`)}
        {tile('Contribution margin', money(k.contributionMargin), 'after ad spend')}
        {tile('Month result', money(k.result), k.burn > 0 ? `burn ${usd(k.burn)}` : 'after fixed costs')}
        {tile('ARPU', money(k.arpu), `AI + fees per user: ${money(Math.round((k.arpu - k.contributionPerSub) * 100) / 100)}`)}
        {tile('Break-even', k.breakEvenSubs === null ? '–' : `${k.breakEvenSubs} paying`, 'to cover fixed costs')}
        {tile('CAC', money(finite(k.cac)), newPaying === 0 ? 'no new paying users' : `${newPaying} new paying`)}
        {tile('LTV', money(k.ltv), 'contribution ÷ churn')}
        {tile('LTV / CAC', k.ltvToCac === null ? '–' : k.ltvToCac.toFixed(1), k.paybackMonths === null ? undefined : `payback ${k.paybackMonths.toFixed(1)} months`)}
      </div>

      <Card className="mb-6">
        <CardTitle>MRR per day (USD)</CardTitle>
        {mrrPoints.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">No snapshots yet. The daily reconcile job writes one each day.</p>
        ) : (
          <TrendLine data={mrrPoints} xKey="day" yKey="MRR" label="Monthly recurring revenue per day" />
        )}
      </Card>

      <Card className="mb-6">
        <CardTitle>Revenue vs costs per day (USD)</CardTitle>
        <BarGroups
          data={chart}
          xKey="day"
          label="Net revenue and costs per day"
          series={[{ key: 'Revenue', label: 'Net revenue', color: '#10b981' }, { key: 'Costs', label: 'Costs', color: '#f59e0b' }]}
        />
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className={h2}>AI cost by model</h2>
          <Table head={['Model', 'Cost']} rows={aiCostBy(ai, 'model').map((r) => [r.key, usd(r.cost)])} />
        </div>
        <div>
          <h2 className={h2}>AI cost by role</h2>
          <Table head={['Role', 'Cost']} rows={aiCostBy(ai, 'role').map((r) => [r.key, usd(r.cost)])} />
        </div>
      </div>

      <h2 className={h2}>Top 20 users by AI cost</h2>
      <div className="mb-2">
        <Table
          head={['User', 'Tier', 'AI cost']}
          rows={byUser.slice(0, 20).map((u) => [<a key={u.userId} className="underline" href={`/users/${u.userId}`}>{u.userId.slice(0, 8)}</a>, tierOf.get(u.userId) ?? 'none', `$${u.cost.toFixed(4)}`])}
        />
      </div>
      {userCostRows.length >= AI_USER_ROWS_CAP ? <p className="mb-6 text-xs text-neutral-500">Based on the latest {AI_USER_ROWS_CAP.toLocaleString('en-US')} calls.</p> : <div className="mb-6" />}

      <h2 id="costs" className={h2}>Fixed costs</h2>
      <form action={addCostEntry} className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-neutral-800 p-4 sm:grid-cols-6">
        <label className="text-xs text-neutral-400">Category
          <select name="category" className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100">
            {COST_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </select>
        </label>
        <label className="text-xs text-neutral-400">Amount (USD)
          <input name="amount" inputMode="decimal" required className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100" />
        </label>
        <label className="text-xs text-neutral-400">Repeats
          <select name="recurrence" className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100">
            <option value="monthly">Every month</option>
            <option value="once">Once</option>
          </select>
        </label>
        <label className="text-xs text-neutral-400">Starts on
          <input name="incurredOn" type="date" defaultValue={today} required className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100" />
        </label>
        <label className="text-xs text-neutral-400 sm:col-span-1">Note
          <input name="note" maxLength={200} className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100" />
        </label>
        <button type="submit" className="self-end rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500">Add cost</button>
      </form>
      <Table
        head={['Category', 'Amount', 'Repeats', 'Starts', 'Note', '']}
        rows={entries.map((e) => [
          e.category.replace('_', ' '), usd(Number(e.amount_usd)), e.recurrence === 'monthly' ? 'Every month' : 'Once', e.incurred_on, e.note ?? '',
          <form key={e.id} action={deleteCostEntry}><input type="hidden" name="id" value={e.id} /><button type="submit" className="text-xs text-red-400 underline">Remove</button></form>,
        ])}
      />
      <p className="mt-3 text-xs text-neutral-600">Store fees and dev agents are entered here too. Monthly costs count in full for every month since they start.</p>
    </>
  );
}
