import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme';
import type { IconProps } from './iconProps';

export type { IconName } from './iconProps';

/**
 * The icon set on Android and the web: Ionicons, outline when idle and filled when active, one stroke weight everywhere.
 * iOS has its own file (`Icon.ios.tsx`) that draws SF Symbols with the same props.
 */
export function Icon({ name, size = 24, tone = 'text', color }: IconProps) {
  const { colors } = useTheme();
  return <Ionicons name={name} size={size} color={color ?? (tone === 'accent' ? colors.accentText : colors[tone])} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden />;
}
