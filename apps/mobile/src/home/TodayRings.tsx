import { Pressable, View } from 'react-native';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Icon, type IconName, ProgressRing, Text } from '../ui';

export interface TodayRing {
  key: string;
  label: string;
  /** What is shown, like "1,240" or "1.5 L". */
  text: string;
  /** For screen readers. */
  description: string;
  value: number;
  goal: number;
  color: string;
  icon: IconName;
  onPress: () => void;
}

/** The day's numbers as small rings: what was eaten and drunk, each opening the place where it is logged. */
export function TodayRings({ rings }: { rings: readonly TodayRing[] }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      {rings.map((r) => (
        <Pressable
          key={r.key}
          accessibilityRole="button"
          accessibilityLabel={r.description}
          onPress={r.onPress}
          style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.card, ...solidShadow(colors.cardShadow, DEPTH.button) }}
        >
          <ProgressRing value={r.value} goal={r.goal} label={r.description} size={34} thickness={5} color={r.color}>
            <Icon name={r.icon} size={14} color={r.color} />
          </ProgressRing>
          <View style={{ flex: 1 }} aria-hidden>
            <Text variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit>{r.text}</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>{r.label}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}
