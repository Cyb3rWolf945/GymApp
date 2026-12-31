import { useId, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import { Text } from './Text';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop } from 'react-native-svg';
import { areaPath, chartRange, scaleSeries, toPath } from '@gymapp/shared';
import { drawDash, lineProgress, pointsOpacity, polylineLength, useRunProgress } from '../motion';
import { useTheme } from '../theme';

const DEFAULT_W = 320;

interface Props {
  /** The line. */
  values: readonly number[];
  /** Faint dots behind the line (raw readings when the line is an average). */
  dots?: readonly number[];
  /** Read out by screen readers: charts are not visible to them. */
  label: string;
  /** A dashed line behind the data (a goal), with a small label. None when absent. */
  reference?: { value: number; label: string } | null;
  /** Line and area colour; defaults to the first chart colour. */
  color?: string;
  /** SVG height in px; defaults to 140. */
  height?: number;
  /** Draw the faint top/middle/bottom guides; defaults to true. */
  guides?: boolean;
}

/** A small line chart: no axes, just the shape of the trend. The numbers are shown in text next to it. */
export function LineChart({ values, dots, label, reference, color, height = 140, guides = true }: Props) {
  const H = height;
  const { colors } = useTheme();
  const lineColor = color ?? colors.chart[0];
  // Each chart has its own gradient id: charts on one page must not share (or override) each other's.
  const areaId = `area-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // Draw at the container's real width (re-measured on resize) so dots stay round and the line fills the card.
  const [measured, setMeasured] = useState(0);
  const W = measured > 0 ? measured - 12 : DEFAULT_W;
  // The line and the dots share the y-scale (so they line up) but each spreads over the full width on its own.
  // The reference line is part of the range, so it always sits inside the box.
  const range = chartRange(values, dots ?? [], reference?.value);
  const refY = reference && values.length > 0 ? scaleSeries([reference.value], W, H, 8, range)[0]?.y : undefined;
  const line = scaleSeries(values, W, H, 8, range);
  const raw = scaleSeries(dots ?? [], W, H, 8, range);
  // The line draws left to right and the points fade in, once on mount. Later data changes don't replay it.
  const mountKey = useState('mount')[0];
  const t = useRunProgress(mountKey, 500);
  const dash = drawDash(polylineLength(line), lineProgress(t));
  const dotsOpacity = pointsOpacity(t);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e: LayoutChangeEvent) => setMeasured(Math.round(e.nativeEvent.layout.width))}>
      <Svg width="100%" height={H} viewBox={`-6 0 ${W + 12} ${H}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lineColor} stopOpacity={0.28} />
            <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {/* Faint guides at the top, middle and bottom of the range. */}
        {guides ? [8, H / 2, H - 8].map((y) => (
          <Line key={y} x1={-6} x2={W + 6} y1={y} y2={y} stroke={colors.divider} strokeWidth={1} opacity={0.6} />
        )) : null}
        {refY !== undefined ? <Line testID="reference-line" x1={-6} x2={W + 6} y1={refY} y2={refY} stroke={colors.accent2} strokeWidth={1.5} strokeDasharray="6 5" /> : null}
        {line.length > 1 ? <Path d={areaPath(line, H)} fill={`url(#${areaId})`} opacity={dotsOpacity} /> : null}
        {raw.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={2.5} fill={colors.muted} opacity={0.5 * dotsOpacity} />
        ))}
        <Path d={toPath(line)} stroke={lineColor} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash.dasharray} strokeDashoffset={dash.dashoffset} />
        {line.length > 0 ? <Circle cx={line[line.length - 1].x} cy={line[line.length - 1].y} r={4} fill={lineColor} opacity={dotsOpacity} /> : null}
      </Svg>
      {refY !== undefined && reference ? (
        <View pointerEvents="none" style={{ position: 'absolute', right: 6, top: Math.max(0, refY - 18) }}>
          <Text variant="small" tone="muted" testID="reference-label">{reference.label}</Text>
        </View>
      ) : null}
    </View>
  );
}
