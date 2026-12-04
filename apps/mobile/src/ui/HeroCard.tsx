import { Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './Text';

/** A large rounded card in the brand colour with one big number and an optional action. */
export function HeroCard({ label, value, unit, action }: { label: string; value: string; unit?: string; action?: { label: string; onPress: () => void } }) {
  const { colors, radius, spacing, minTapTarget, elevation } = useTheme();
  return (
    <View accessible={!action} accessibilityLabel={action ? undefined : `${label}: ${value}${unit ? ` ${unit}` : ''}`} style={[{ backgroundColor: colors.accent, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.sm }, elevation.mid]}>
      <Text variant="small" style={{ color: colors.onAccent }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
        <Text variant="display" style={{ color: colors.onAccent, fontSize: 56, lineHeight: 62 }}>{value}</Text>
        {unit ? <Text variant="heading" style={{ color: colors.onAccent }}>{unit}</Text> : null}
      </View>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: minTapTarget, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.onAccent, opacity: pressed ? 0.8 : 1 })}>
          <Text variant="bodyStrong" style={{ color: colors.accent }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
