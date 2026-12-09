import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

/** An icon is named by its Ionicons name on every platform (iOS draws the matching SF Symbol, see `iconMap.ts`). */
export type IconName = ComponentProps<typeof Ionicons>['name'];

export interface IconProps {
  name: IconName;
  size?: number;
  /** A palette colour name; defaults to the text colour. */
  tone?: 'text' | 'muted' | 'accent' | 'accent2' | 'danger' | 'success';
  /** Pass a literal colour (tab bars hand over their own tint). */
  color?: string;
}
