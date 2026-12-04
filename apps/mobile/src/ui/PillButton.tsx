import { Pressable } from 'react-native';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** A bold pill CTA with an optional trailing icon (an arrow). Use one per screen. */
export function PillButton({ label, onPress, icon, disabled = false }: { label: string; onPress: () => void; icon?: IconName; disabled?: boolean }) {
  const { colors, radius, spacing, minTapTarget, elevation } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: Math.max(minTapTarget, 52), paddingHorizontal: spacing.xl, borderRadius: radius.pill, backgroundColor: colors.accent, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, elevation.mid]}
    >
      <Text variant="bodyStrong" style={{ color: colors.onAccent }}>{label}</Text>
      {icon ? <Icon name={icon} size={20} color={colors.onAccent} /> : null}
    </Pressable>
  );
}
