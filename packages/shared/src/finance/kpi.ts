// Pure P&L key-performance-indicator math. All amounts are plain numbers (same currency, EUR or USD).

/** Revenue minus the direct cost of delivery: `netRevenue - aiCost - paymentFees`. */
export function grossMargin(netRevenue: number, aiCost: number, paymentFees: number): number {
  return netRevenue - aiCost - paymentFees;
}

/** Gross margin after the ad spend that bought the traffic. */
export function contributionMargin(grossMargin: number, adSpend: number): number {
  return grossMargin - adSpend;
}

/** How many paying subscribers cover the fixed monthly costs. Rounded up; Infinity when contribution ≤ 0. */
export function breakEvenSubscribers(fixedCostsMonthly: number, contributionPerSubscriber: number): number {
  if (contributionPerSubscriber <= 0) return Infinity;
  return Math.ceil(fixedCostsMonthly / contributionPerSubscriber);
}

/** Customer acquisition cost. Infinity when `newPaying` is 0 (nothing to divide by). */
export function cac(adSpend: number, newPaying: number): number {
  return newPaying <= 0 ? Infinity : adSpend / newPaying;
}

/** Lifetime value: ARPU ÷ monthly churn. Infinity when churn is 0. */
export function ltv(arpuMonthly: number, monthlyChurn: number): number {
  return monthlyChurn <= 0 ? Infinity : arpuMonthly / monthlyChurn;
}

/** Months to pay back the acquisition cost. Infinity when the monthly contribution ≤ 0. */
export function paybackMonths(cac: number, contributionPerSubscriberMonthly: number): number {
  return contributionPerSubscriberMonthly <= 0 ? Infinity : cac / contributionPerSubscriberMonthly;
}
