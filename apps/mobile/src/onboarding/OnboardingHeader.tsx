import { Pressable, View } from 'react-native';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Icon, ProgressBar } from '../ui';

/**
 * The onboarding top bar from the playful mockups: a compact back button and the lime progress bar on the same row.
 * `step` is 1-based, like `ProgressBar`.
 */
export function OnboardingHeader({ step, total, label, onBack }: { step: number; total: number; label: string; onBack: () => void }) {
  const { colors, spacing, minTapTarget } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Pressable
        testID="onboarding-back"
        accessibilityRole="button"
        accessibilityLabel={en.common.back}
        onPress={onBack}
        hitSlop={4}
        style={[
          {
            width: 44,
            height: 44,
            minWidth: minTapTarget,
            minHeight: minTapTarget,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.card,
          },
          solidShadow(colors.cardShadow, DEPTH.small),
        ]}
      >
        <Icon name="chevron-back" size={24} color={colors.ink} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <ProgressBar step={step} total={total} label={label} />
      </View>
    </View>
  );
}
