import { View } from 'react-native';
import type { PaidTier, PlanRecommendation } from '@gymapp/shared';
import { useCoach } from '../coach/useCoach';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Mascot, Text } from '../ui';
import { advice, basedOn } from './advice';

/** The coach's word on the plan that is picked, and what it is based on. */
export function CoachAdvice({ recommendation, selected }: { recommendation: PlanRecommendation; selected: PaidTier }) {
  const { colors, radius, spacing } = useTheme();
  const coach = useCoach();
  const name = en.coach.mascots[coach.kind].name;
  const { mood, line } = advice(recommendation, selected);
  const chips = basedOn(recommendation.reasons);
  return (
    <View style={{ gap: spacing.sm }}>
      <View testID="coach-advice" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs, paddingTop: spacing.md, paddingRight: spacing.sm, paddingLeft: spacing.xs, borderRadius: radius.xl, backgroundColor: colors.violet, marginBottom: DEPTH.card, overflow: 'hidden', ...solidShadow(colors.violetDeep, DEPTH.card) }}>
        <Mascot kind={coach.kind} mood={mood} size={76} dark />
        <View accessibilityLiveRegion="polite" style={{ flex: 1, paddingBottom: spacing.md }}>
          <Text variant="footnote" style={{ color: colors.onViolet, textTransform: 'uppercase' }}>{en.paywall.advice.title(name)}</Text>
          <Text variant="bodyStrong" style={{ color: colors.onViolet }}>{line}</Text>
        </View>
      </View>
      {chips.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs }}>
          <Text variant="footnote" tone="muted" style={{ paddingVertical: spacing.xs }}>{en.paywall.advice.basedOn}</Text>
          {chips.map((c) => (
            <View key={c} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.divider }}>
              <Text variant="footnote" tone="accent2">{c}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
