import { Pressable, View } from 'react-native';
import { useHaptics } from '../motion';
import { useTheme } from '../theme';
import { Icon, Text } from '../ui';
import type { ScaleLevel } from './summary';

/** Five big tiles in a row, lowest to highest: an icon and a short label each. One can be chosen; tapping it again clears it. */
export function ScaleTiles({ levels, value, onChange }: { levels: readonly ScaleLevel[]; value: number | null; onChange: (index: number | null) => void }) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const haptic = useHaptics();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
      {levels.map((l, i) => {
        const selected = value === i;
        return (
          <Pressable
            key={l.label}
            accessibilityRole="checkbox"
            accessibilityLabel={l.label}
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            onPress={() => {
              if (!selected) haptic();
              onChange(selected ? null : i);
            }}
            style={{
              flex: 1,
              minHeight: Math.max(minTapTarget, 76),
              alignItems: 'center',
              justifyContent: 'center',
              gap: spacing.xs,
              paddingVertical: spacing.sm,
              paddingHorizontal: 2,
              borderRadius: radius.md,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? colors.accentBorder : colors.border,
              backgroundColor: selected ? colors.accentSubtle : colors.surfaceAlt,
            }}
          >
            <Icon name={l.icon} size={26} tone={selected ? 'accent' : 'muted'} />
            <Text variant="caption" tone={selected ? 'default' : 'muted'} numberOfLines={1} style={{ textAlign: 'center' }}>{l.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
