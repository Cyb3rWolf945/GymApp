import { View, useWindowDimensions } from 'react-native';
import { useTheme } from '../theme';
import { statColumns } from './designLogic';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface Stat {
  icon: IconName;
  value: string;
  label: string;
}

/** One stat: icon, a big number, a small label. */
export function IconStatTile({ icon, value, label }: Stat) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, gap: spacing.xs, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.divider, padding: spacing.lg }}>
      <Icon name={icon} size={22} tone="accent" />
      <Text variant="title" numberOfLines={1}>{value}</Text>
      <Text variant="caption" tone="muted" numberOfLines={2}>{label}</Text>
    </View>
  );
}

/** Stat tiles in a grid: 2 per row on a phone, 4 on desktop. */
export function StatGrid({ stats }: { stats: readonly Stat[] }) {
  const { spacing } = useTheme();
  const cols = statColumns(useWindowDimensions().width);
  const rows: Stat[][] = [];
  for (let i = 0; i < stats.length; i += cols) rows.push(stats.slice(i, i + cols));
  return (
    <View style={{ gap: spacing.md }}>
      {rows.map((row) => (
        <View key={row[0].label} style={{ flexDirection: 'row', gap: spacing.md }}>
          {row.map((s) => <IconStatTile key={s.label} {...s} />)}
          {/* a short last row keeps tiles the same width */}
          {Array.from({ length: cols - row.length }, (_, i) => <View key={`pad${i}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}
