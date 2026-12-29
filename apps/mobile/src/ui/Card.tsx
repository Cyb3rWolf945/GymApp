import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import { DEPTH, solidShadow, useTheme } from '../theme';

/** A card: a flat fill on a solid drop shadow, no outline. `raised` uses the tinted surface and a taller drop. */
export function Card({ children, style, raised = false, ...rest }: ViewProps & { children: ReactNode; raised?: boolean }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      {...rest}
      style={[
        { backgroundColor: raised ? colors.surfaceAlt : colors.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: DEPTH.card },
        solidShadow(colors.cardShadow, DEPTH.card),
        style,
      ]}
    >
      {children}
    </View>
  );
}
