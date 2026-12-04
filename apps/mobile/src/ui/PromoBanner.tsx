import { Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/**
 * A tooltip-style banner: a small pointer on top aims at the icon above it, then a title, one line and a button. For a trial or
 * an offer that exists; it never counts down or says "last chance".
 */
export function PromoBanner({ icon, title, body, actionLabel, onAction }: { icon: IconName; title: string; body: string; actionLabel: string; onAction: () => void }) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  return (
    <View style={{ gap: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.lg }}>
        <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSubtle, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={20} tone="accent" />
          <View testID="promo-dot" style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.accent }} />
        </View>
      </View>
      {/* The pointer: a rotated square half hidden behind the card, centred under the icon. */}
      <View style={{ marginLeft: spacing.lg + 14, width: 14, height: 14, marginBottom: -7, marginTop: 4, backgroundColor: colors.surface, borderLeftWidth: 1, borderTopWidth: 1, borderColor: colors.divider, transform: [{ rotate: '45deg' }], zIndex: 1 }} />
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.divider, padding: spacing.lg, gap: spacing.sm }}>
        <Text variant="heading">{title}</Text>
        <Text tone="muted">{body}</Text>
        <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: minTapTarget, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 })}>
          <Text variant="bodyStrong" style={{ color: colors.onAccent }}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}
