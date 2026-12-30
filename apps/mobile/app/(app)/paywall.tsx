import { useLocalSearchParams, useRouter } from 'expo-router';
import { type PaidTier, PAID_TIERS } from '@gymapp/shared';
import { PlanComparison } from '../../src/billing/PlanComparison';
import { usePlanPicker } from '../../src/billing/PlanPicker';
import { en } from '../../src/copy/en';
import { useTheme } from '../../src/theme';
import { Button, Screen, Text } from '../../src/ui';

const t = en.paywall;

/** Screen 16. Prices come from `plan_prices` (with the user's A/B variant); Stripe Checkout runs on web only. Same pattern as the account modal: pick a card, then one button for it. */
export default function Paywall() {
  const router = useRouter();
  const { spacing } = useTheme();
  // Deep links from an Elite-only screen (coach chat): `?tier=elite` preselects that card, keeping the default interval.
  const { tier } = useLocalSearchParams<{ tier?: string }>();
  const initial = PAID_TIERS.includes(tier as PaidTier) ? { tier: tier as PaidTier, interval: 'month' as const } : undefined;
  const picker = usePlanPicker({
    placement: 'paywall',
    ...(initial ? { initial } : {}),
    secondary: (
      <Button
        label={en.common.continue}
        variant="ghost"
        size="small"
        onPress={() => router.replace('/')}
      />
    ),
  });
  return (
    <Screen variant="dashboard" style={{ gap: spacing.md }} footer={picker.footer}>
      <Text style={{ fontSize: 28, lineHeight: 34, fontWeight: '900' }}>{t.title}</Text>
      {picker.body}
      <PlanComparison />
    </Screen>
  );
}
