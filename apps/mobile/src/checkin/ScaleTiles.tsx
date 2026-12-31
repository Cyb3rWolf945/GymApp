import { Pressable, View } from 'react-native';
import { useHaptics } from '../motion';
import { solidShadow, useTheme } from '../theme';
import { Icon, Text } from '../ui';
import type { ScaleLevel } from './summary';

/** Five big tiles in a row, lowest to highest: an icon and a short label each. One can be chosen; tapping it again clears it. */
export function ScaleTiles({ levels, value, onChange }: { levels: readonly ScaleLevel[]; value: number | null; onChange: (index: number | null) => void }) {
  const { colors } = useTheme();
  const haptic = useHaptics();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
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
              minHeight: 74,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 8,
              paddingHorizontal: 4,
              borderRadius: 18,
              backgroundColor: selected ? colors.violet : colors.page,
              ...(selected ? solidShadow(colors.violetDeep, 4) : solidShadow(colors.divider, 3)),
            }}
          >
            <Icon name={l.icon} size={26} color={selected ? colors.onViolet : colors.muted} />
            <Text variant="caption" numberOfLines={1} style={{ textAlign: 'center', color: selected ? colors.onViolet : colors.ink }}>{l.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
