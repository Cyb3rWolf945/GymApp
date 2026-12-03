import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { FLOOR_Y, type Joint, type StepFigure, stepFigures } from '@gymapp/shared';
import { en } from '../copy/en';
import { useBreakpoint, useTheme } from '../theme';
import { BottomSheet, Text } from '../ui';

const x = en.exercise;

/** Draws one pose. Original artwork, drawn from coordinates in `@gymapp/shared`. The caller describes it for screen readers. */
function Figure({ figure, size }: { figure: StepFigure; size: number }) {
  const { colors } = useTheme();
  const p = figure.pose;
  const at = (j: Joint) => ({ x: p[j][0], y: p[j][1] });
  const line = (a: Joint, b: Joint, color: string, w = 4) => <Line x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={color} strokeWidth={w} strokeLinecap="round" />;
  const hold = at('wrist');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Line x1={4} y1={FLOOR_Y + 3} x2={96} y2={FLOOR_Y + 3} stroke={colors.divider} strokeWidth={2} strokeLinecap="round" />
      {figure.bench ? <Rect x={18} y={70} width={52} height={5} rx={2} fill={colors.divider} /> : null}
      {line('shoulder', 'hip', colors.text, 5)}
      {line('hip', 'knee', colors.muted)}
      {line('knee', 'ankle', colors.muted)}
      {line('shoulder', 'elbow', colors.accentText)}
      {line('elbow', 'wrist', colors.accentText)}
      <Circle cx={at('head').x} cy={at('head').y} r={6} fill={colors.text} />
      {figure.prop === 'barbell' ? <Line x1={hold.x - 12} y1={hold.y} x2={hold.x + 12} y2={hold.y} stroke={colors.accentText} strokeWidth={3} strokeLinecap="round" /> : null}
      {figure.prop !== 'none' ? <Circle cx={hold.x} cy={hold.y} r={figure.prop === 'barbell' ? 5 : 4} fill={colors.accentText} /> : null}
    </Svg>
  );
}

/** One figure per step, as a swipeable row on phones and a grid on wider screens. Tap a figure to enlarge it. Nothing when we have no figure for the exercise. */
export function StepFigures({ slug, name, steps }: { slug: string; name: string; steps: string[] }) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const wide = useBreakpoint() !== 'compact';
  const [open, setOpen] = useState<number | null>(null);
  const figures = steps.length > 0 ? stepFigures(slug, steps.length) : null;
  if (steps.length === 0) return null;
  if (!figures) return <Text testID="step-figures-placeholder" variant="caption" tone="muted">{x.noPictures}</Text>;
  const alt = (i: number) => x.stepImage(i + 1, steps.length, name, steps[i]!);
  const tiles = figures.map((f, i) => (
    <Pressable
      key={i}
      testID={`step-figure-${i + 1}`}
      accessibilityRole="imagebutton"
      accessibilityLabel={alt(i)}
      accessibilityHint={x.stepEnlarge}
      onPress={() => setOpen(i)}
      style={{ width: wide ? 112 : 136, minHeight: minTapTarget, alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface }}
    >
      <Figure figure={f} size={wide ? 96 : 120} />
      <Text variant="caption" tone="muted">{x.stepLabel(i + 1)}</Text>
    </Pressable>
  ));
  const shown = open === null ? null : figures[open]!;
  return (
    <View testID="step-figures">
      {wide ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>{tiles}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={136 + spacing.sm} decelerationRate="fast" contentContainerStyle={{ gap: spacing.sm }}>
          {tiles}
        </ScrollView>
      )}
      <BottomSheet visible={open !== null} onClose={() => setOpen(null)} title={open === null ? undefined : x.stepLabel(open + 1)} closeLabel={en.common.close} dialogFrom="medium">
        {shown && open !== null ? (
          <View style={{ alignItems: 'center', gap: spacing.md }}>
            <View accessible accessibilityRole="image" accessibilityLabel={alt(open)}>
              <Figure figure={shown} size={280} />
            </View>
            <Text>{steps[open]}</Text>
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
