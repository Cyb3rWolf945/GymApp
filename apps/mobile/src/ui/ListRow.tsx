import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useFeedback } from '../motion';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { truncateValue } from './designLogic';
import { Icon, type IconName } from './Icon';
import { HAIRLINE } from './Separator';
import { Text } from './Text';

interface RowProps {
  label: string;
  icon?: IconName;
  /** A second line under the label. */
  subtitle?: string;
  /** The colour of the icon's rounded square: `accent` (a light tint, the default) or a filled iOS system colour. */
  iconTone?: 'accent' | 'red' | 'green' | 'orange' | 'blue';
  /** The muted value on the right ("Metric"); long values end in an ellipsis. */
  value?: string;
  onPress?: () => void;
  /** No divider under the last row of a section. */
  last?: boolean;
  /** A control instead of the chevron (a switch). */
  trailing?: ReactNode;
  /** A picture instead of the icon tile (the coach). */
  leading?: ReactNode;
}

/** A full-width row: coloured icon, label, muted value, chevron. A button when it has `onPress`. */
export function ListRow({ label, icon, subtitle, iconTone = 'accent', value, onPress, last = false, trailing, leading }: RowProps) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const feedback = useFeedback();
  // The hairline under a row starts after the icon (iOS inset separator) and the last row of a section has none.
  const inset = icon ? 36 + spacing.md : 0;
  // The icon sits in a rounded square: a light tint with an accent glyph, or a filled system colour with the matching on-colour glyph.
  const tile = { accent: [colors.accentSubtle, null], red: [colors.systemRed, colors.onDanger], green: [colors.systemGreen, colors.onSuccess], orange: [colors.systemOrange, colors.onWarning], blue: [colors.info, colors.onInfo] }[iconTone];
  const body = (
    <View style={{ minHeight: Math.max(minTapTarget, 56), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
      {leading}
      {icon ? (
        <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: tile[0], alignItems: 'center', justifyContent: 'center' }}>
          {tile[1] ? <Icon name={icon} size={20} color={tile[1]} /> : <Icon name={icon} size={20} tone="accent" />}
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{label}</Text>
        {subtitle ? <Text variant="footnote" tone="muted" numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {value ? <Text variant="small" tone="muted" numberOfLines={1} style={{ maxWidth: '45%' }}>{truncateValue(value, 28)}</Text> : null}
      {trailing ?? (onPress ? <Icon name="chevron-forward" size={18} tone="muted" /> : null)}
      {last ? null : <View pointerEvents="none" style={{ position: 'absolute', left: inset, right: 0, bottom: 0, height: HAIRLINE, backgroundColor: colors.separator }} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      onPress={() => {
        feedback('choice');
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {body}
    </Pressable>
  );
}

/**
 * A section: a header over its rows. `grouped` is the iOS inset grouped list: a small uppercase header above one rounded card of
 * rows (grouped surface, no outline, hairlines inset from the left). Without it, a bold heading over plain rows.
 */
export function ListSection({ title, footer, grouped = false, children }: { title?: string; /** Small text under the card (an explanation of the rows above). */ footer?: string; grouped?: boolean; children: ReactNode }) {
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
      <View style={grouped ? { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', paddingHorizontal: spacing.lg, marginBottom: DEPTH.card, ...solidShadow(colors.cardShadow, DEPTH.card) } : undefined}>{children}</View>
      {footer ? <Text variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.lg }}>{footer}</Text> : null}
    </View>
  );
}
