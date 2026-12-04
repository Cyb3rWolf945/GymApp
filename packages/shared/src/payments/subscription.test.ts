import { describe, expect, it } from 'vitest';
import { summarizeSubscription } from './subscription.ts';

describe('summarizeSubscription', () => {
  it('reads the tier of an active or trialing subscription', () => {
    expect(summarizeSubscription({ tier: 'elite', status: 'active' })).toEqual({ tier: 'elite', paid: true, trialing: false });
    expect(summarizeSubscription({ tier: 'pro', status: 'trialing' })).toEqual({ tier: 'pro', paid: true, trialing: true });
    expect(summarizeSubscription({ tier: 'basic', status: 'past_due' }).paid).toBe(true);
  });
  it('is free without a row, with a dead subscription or an unknown tier', () => {
    const free = { tier: 'none', paid: false, trialing: false };
    expect(summarizeSubscription(null)).toEqual(free);
    expect(summarizeSubscription({ tier: 'pro', status: 'canceled' })).toEqual(free);
    expect(summarizeSubscription({ tier: 'platinum', status: 'active' })).toEqual(free);
    expect(summarizeSubscription({ tier: 'none', status: 'active' })).toEqual(free);
  });
});
