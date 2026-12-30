import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme';
import { ringFraction } from './designLogic';

/** A big ring that fills to value/goal, with content (a percentage) in the middle. `label` is what screen readers read instead of the drawing. */
export function ProgressRing({ value, goal, label, size = 140, color, thickness, children }: { value: number; goal: number; label: string; size?: number; color?: string; thickness?: number; children?: ReactNode }) {
  const { colors } = useTheme();
  const stroke = thickness ?? Math.max(10, Math.round(size / 9));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = ringFraction(value, goal);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }} aria-hidden>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
        {f > 0 ? <Circle cx={size / 2} cy={size / 2} r={r} stroke={color ?? colors.accent} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${f * c} ${c}`} /> : null}
      </Svg>
      {children}
    </View>
  );
}
