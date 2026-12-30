import { type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { useTheme } from '../theme';
import { Card, Text } from '../ui';

interface Props {
  dayName: string;
  meta: string;
  /** "Today · Day 2 of 4". */
  pill: string;
  children: ReactNode;
}

/** Today's workout as the hero of the screen: which day of the plan it is, its name and the facts, a dumbbell, then the content. */
export function WorkoutHero({ dayName, meta, pill, children }: Props) {
  const { colors, radius, spacing } = useTheme();
  const day = spacing.md - 2; // 10 px: the hero breathes a little tighter than a plain card, so the week's cards stay above the tab bar.
  return (
    <Card testID="workout-hero" style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: day }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <View style={{ alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.violetTint }}>
            <Text variant="caption" style={{ color: colors.violetText }}>{pill}</Text>
          </View>
          <Text variant="title">{dayName}</Text>
          <Text variant="small" tone="muted">{meta}</Text>
        </View>
        <Svg width={66} height={66} viewBox="0 0 92 92" aria-hidden>
          <Circle cx={46} cy={46} r={44} fill={colors.coralTint} />
          <Rect x={14} y={40} width={64} height={12} rx={6} fill={colors.ink} />
          <Rect x={16} y={26} width={14} height={40} rx={6} fill={colors.coral} />
          <Rect x={62} y={26} width={14} height={40} rx={6} fill={colors.coral} />
          <Rect x={8} y={33} width={8} height={26} rx={4} fill={colors.sun} />
          <Rect x={76} y={33} width={8} height={26} rx={4} fill={colors.sun} />
        </Svg>
      </View>
      {children}
    </Card>
  );
}
