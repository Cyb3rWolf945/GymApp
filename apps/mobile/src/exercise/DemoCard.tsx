import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { demoPhase, FLOOR_Y, type Joint, type StepFigure } from '@gymapp/shared';
import { en } from '../copy/en';
import { useReducedMotion } from '../motion';
import { solidShadow, useTheme } from '../theme';
import { Icon, Text } from '../ui';

const x = en.exercise;
const STEP_MS = 1400;

/** One pose, drawn from the coordinates in `@gymapp/shared`. */
function Figure({ figure }: { figure: StepFigure }) {
  const { colors } = useTheme();
  const p = figure.pose;
  const at = (j: Joint) => ({ x: p[j][0], y: p[j][1] });
  const line = (a: Joint, b: Joint, color: string, w = 6) => <Line x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={color} strokeWidth={w} strokeLinecap="round" />;
  const hold = at('wrist');
  return (
    <Svg width="100%" height={150} viewBox="0 0 100 100" aria-hidden>
      <Line x1={4} y1={FLOOR_Y + 3} x2={96} y2={FLOOR_Y + 3} stroke={colors.missed.stripe} strokeWidth={2} strokeLinecap="round" />
      {figure.bench ? <Rect x={18} y={70} width={52} height={5} rx={2} fill={colors.ink} /> : null}
      {line('shoulder', 'hip', colors.violet, 8)}
      {line('hip', 'knee', colors.violetDeep)}
      {line('knee', 'ankle', colors.violetDeep)}
      {line('shoulder', 'elbow', colors.violet)}
      {line('elbow', 'wrist', colors.violet)}
      <Circle cx={at('head').x} cy={at('head').y} r={7} fill={colors.sun} />
      {figure.prop === 'barbell' ? <Line x1={hold.x - 14} y1={hold.y} x2={hold.x + 14} y2={hold.y} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" /> : null}
      {figure.prop !== 'none' ? <Circle cx={hold.x} cy={hold.y} r={figure.prop === 'barbell' ? 7 : 5} fill={colors.coral} /> : null}
    </Svg>
  );
}

interface Props {
  name: string;
  steps: readonly string[];
  figures: readonly StepFigure[];
  step: number;
  onStep: (step: number) => void;
}

/**
 * The moving demo: the figure for the current step, its phase and tempo, play / pause and one segment per step. With reduced
 * motion nothing plays by itself: the segments (and the steps below) still move between pictures.
 */
export function DemoCard({ name, steps, figures, step, onStep }: Props) {
  const { colors, radius, spacing } = useTheme();
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const running = playing && !reduced;
  useEffect(() => {
    if (!running) return;
    const i = setInterval(() => onStep((step + 1) % steps.length), STEP_MS);
    return () => clearInterval(i);
  }, [running, step, steps.length, onStep]);
  const phase = demoPhase(step, steps.length);
  const pill = { position: 'absolute', top: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.sm } as const;
  return (
    <View testID="demo-card" style={[{ borderRadius: radius.xl, backgroundColor: colors.coralTint, paddingTop: spacing.xl * 2, paddingBottom: spacing.sm, paddingHorizontal: spacing.md, gap: spacing.xs }, solidShadow(colors.coralShadow, 6)]}>
      <View accessible accessibilityRole="image" accessibilityLabel={x.stepImage(step + 1, steps.length, name, steps[step] ?? '')}>
        <Figure figure={figures[step]!} />
      </View>
      <View style={[pill, { left: spacing.md, backgroundColor: colors.card }]}>
        <Text variant="bodyStrong">{x.demo.step(step + 1, x.demo.phases[phase])}</Text>
      </View>
      <View style={[pill, { right: spacing.md, backgroundColor: colors.ink }]}>
        <Text variant="caption" style={{ color: colors.background }}>{x.demo.tempo[phase]}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {reduced ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? x.demo.pause : x.demo.play} onPress={() => setPlaying((v) => !v)} style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={playing ? 'pause' : 'play'} size={18} color={colors.lime} />
          </Pressable>
        )}
        {steps.map((_, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={x.demo.showStep(i + 1)} aria-current={i === step} onPress={() => { setPlaying(false); onStep(i); }} style={{ flex: 1, height: 44, justifyContent: 'center' }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: i <= step ? colors.ink : colors.missed.border }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
