import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { MascotKind } from '@gymapp/shared';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Card, Mascot, Text } from '../ui';

const t = en.workout.summary;

/** The violet top of "Workout done": the cheering coach with a trophy, what they say, and the title. */
export function DoneHeader({ kind, title, subtitle, line, under }: { kind: MascotKind; title: string; subtitle: string; line: string; under: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ backgroundColor: colors.head, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, alignSelf: 'stretch' }}>
        <View>
          <Mascot kind={kind} mood="cheer" size={110} />
          <Svg width={40} height={40} viewBox="0 0 120 120" style={{ position: 'absolute', right: -6, bottom: 4 }} aria-hidden>
            <Path d="M38 26h44v22a22 22 0 0 1-44 0z" fill={colors.sun} />
            <Path d="M38 32H26v6a12 12 0 0 0 12 12M82 32h12v6a12 12 0 0 1-12 12" fill="none" stroke={colors.sun} strokeWidth={8} strokeLinecap="round" />
            <Rect x={54} y={70} width={12} height={14} fill={colors.sunDeep} />
            <Rect x={40} y={84} width={40} height={14} rx={5} fill={colors.onAccent} />
          </Svg>
        </View>
        <View testID="done-bubble" accessibilityLiveRegion="polite" style={{ flex: 1, marginBottom: spacing.xl, padding: spacing.md, borderRadius: radius.lg, borderBottomLeftRadius: 4, backgroundColor: colors.card }}>
          <Text variant="bodyStrong">{line}</Text>
          <Text variant="caption" tone="muted">{under}</Text>
        </View>
      </View>
      <Text variant="title" accessibilityRole="header" aria-level={1} style={{ color: colors.onViolet, textAlign: 'center' }}>{title}</Text>
      <Text variant="small" style={{ color: colors.onViolet, textAlign: 'center' }}>{subtitle}</Text>
    </View>
  );
}

export function StatTiles({ tiles }: { tiles: readonly { label: string; value: string; highlight?: boolean }[] }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {tiles.map((tile) => (
        <View
          key={tile.label}
          accessible
          accessibilityLabel={`${tile.label}: ${tile.value}`}
          style={{ flexGrow: 1, flexBasis: '22%', padding: spacing.sm, borderRadius: radius.lg, backgroundColor: tile.highlight ? colors.sunTint : colors.card, ...solidShadow(colors.cardShadow, DEPTH.button) }}
        >
          <Text variant="caption" style={{ color: tile.highlight ? colors.onSun : colors.muted }} aria-hidden>{tile.label}</Text>
          <Text variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit aria-hidden>{tile.value}</Text>
        </View>
      ))}
    </View>
  );
}

/** Ten segments from lime to coral, filled up to the effort of this workout, with a note. */
export function EffortMeter({ score }: { score: number | null }) {
  const { colors, spacing } = useTheme();
  const notes = en.coach.effortNotes;
  const note = score === null ? notes.none : score >= 9 ? notes.max : score >= 7 ? notes.hard : notes.light;
  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="heading">{t.effortTitle}</Text>
        {score === null ? null : <Text variant="heading">{`${score}${t.outOf}`}</Text>}
      </View>
      <View testID="effort-meter" accessible accessibilityRole="progressbar" accessibilityLabel={t.effortTitle} accessibilityValue={{ min: 0, max: 10, now: score ?? 0 }} aria-valuemin={0} aria-valuemax={10} aria-valuenow={score ?? 0} style={{ flexDirection: 'row', gap: 4 }}>
        {colors.effort.map((c, i) => (
          <View key={i} style={{ flex: 1, height: 14, borderRadius: 5, backgroundColor: score !== null && i < score ? c : colors.track }} />
        ))}
      </View>
      <Text variant="small" tone="muted">{note}</Text>
    </Card>
  );
}
