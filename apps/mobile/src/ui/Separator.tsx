import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';

/** The thinnest line the screen can draw (a device pixel), for separators between rows. */
export const HAIRLINE = StyleSheet.hairlineWidth;

/** A hairline separator in the iOS `separator` colour; `inset` leaves room on the left, like a list row under its icon. */
export function Separator({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ height: HAIRLINE, marginLeft: inset, backgroundColor: colors.separator }, style]} />;
}
