import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { truncateValue } from './designLogic';
import { Icon, type IconName } from './Icon';
import { HAIRLINE } from './Separator';
import { Text } from './Text';

interface RowProps {
  label: string;
  icon?: IconName;
  /** The muted value on the right ("Metric"); long values end in an ellipsis. */
  value?: string;
  onPress?: () => void;
  /** No divider under the last row of a section. */
  last?: boolean;
  /** A control instead of the chevron (a switch). */
  trailing?: ReactNode;
}

/** A full-width row: coloured icon, label, muted value, chevron. A button when it has `onPress`. */
export function ListRow({ label, icon, value, onPress, last = false, trailing }: RowProps) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  // The hairline under a row starts after the icon (iOS inset separator) and the last row of a section has none.
  const inset = icon ? 36 + spacing.md : 0;
  const body = (
    <View style={{ minHeight: Math.max(minTapTarget, 56), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
      {icon ? (
        <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.accentSubtle, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={20} tone="accent" />
        </View>
      ) : null}
      <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{label}</Text>
      {value ? <Text variant="small" tone="muted" numberOfLines={1} style={{ maxWidth: '45%' }}>{truncateValue(value, 28)}</Text> : null}
      {trailing ?? (onPress ? <Icon name="chevron-forward" size={18} tone="muted" /> : null)}
      {last ? null : <View pointerEvents="none" style={{ position: 'absolute', left: inset, right: 0, bottom: 0, height: HAIRLINE, backgroundColor: colors.separator }} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {body}
    </Pressable>
  );
}

/**
 * A section: a header over its rows. `grouped` is the iOS inset grouped list: a small uppercase header above one rounded card of
 * rows (grouped surface, no outline, hairlines inset from the left). Without it, a bold heading over plain rows.
 */
export function ListSection({ title, grouped = false, children }: { title?: string; grouped?: boolean; children: ReactNode }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {title ? (
        grouped ? (
          <Text variant="footnote" tone="muted" accessibilityRole="header" aria-level={2} style={{ textTransform: 'uppercase', paddingHorizontal: spacing.lg }}>{title}</Text>
        ) : (
          <Text variant="heading" accessibilityRole="header" aria-level={2}>{title}</Text>
        )
      ) : null}
      <View style={grouped ? { backgroundColor: colors.secondaryGroupedBackground, borderRadius: radius.md, overflow: 'hidden', paddingHorizontal: spacing.lg } : undefined}>{children}</View>
    </View>
  );
}
