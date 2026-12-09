import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolView } from 'expo-symbols';
import { useTheme } from '../theme';
import { ICON_WEIGHT, sfSymbolFor } from './iconMap';
import type { IconProps } from './iconProps';

export type { IconName } from './iconProps';

/** iOS: the SF Symbol for the icon (regular weight everywhere), or the Ionicons glyph when SF Symbols has no match. */
export function Icon({ name, size = 24, tone = 'text', color }: IconProps) {
  const { colors } = useTheme();
  const tint = color ?? (tone === 'accent' ? colors.accentText : colors[tone]);
  const symbol = sfSymbolFor(name);
  if (!symbol) return <Ionicons name={name} size={size} color={tint} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden />;
  return (
    <SymbolView
      name={symbol}
      size={size}
      tintColor={tint}
      weight={ICON_WEIGHT}
      resizeMode="scaleAspectFit"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    />
  );
}
