import { Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props {
  icon: IconName;
  /** Names the action for screen readers; shown under the button unless `hideLabel`. */
  label: string;
  onPress: () => void;
  /** A small dot on the corner: something new. */
  badge?: boolean;
  hideLabel?: boolean;
  /** The icon sits on the brand colour instead of a plain surface. */
  filled?: boolean;
}

/** A round icon button with its label under it. Round and at least the minimum tap target. */
export function IconAction({ icon, label, onPress, badge = false, hideLabel = false, filled = false }: Props) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const size = Math.max(minTapTarget, 48);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', gap: spacing.xs, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: size, height: size, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? colors.accent : colors.surfaceAlt, borderWidth: 1, borderColor: filled ? colors.accentBorder : colors.border }}>
        <Icon name={icon} size={22} color={filled ? colors.onAccent : colors.text} />
        {badge ? <View testID="icon-action-badge" style={{ position: 'absolute', top: 10, right: 10, width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.surfaceAlt }} /> : null}
      </View>
      {hideLabel ? null : <Text variant="caption" tone="muted" numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}
