import type { Tier } from './pricing.ts';

export interface SubscriptionSummary {
  tier: Tier;
  /** An active or trialing subscription (a past-due one still counts: access has a grace period). */
  paid: boolean;
  trialing: boolean;
}

/** What Settings shows about the user's own subscription, from their `entitlements` row (null when they have none). */
export function summarizeSubscription(row: { tier?: string | null; status?: string | null } | null | undefined): SubscriptionSummary {
  const tier: Tier = row?.tier === 'basic' || row?.tier === 'pro' || row?.tier === 'elite' ? row.tier : 'none';
  const status = row?.status ?? '';
  const paid = tier !== 'none' && (status === 'active' || status === 'trialing' || status === 'past_due');
  return { tier: paid ? tier : 'none', paid, trialing: paid && status === 'trialing' };
}
