import { Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { MascotKind } from '@gymapp/shared';
import { useChunkyPress } from '../motion';
import { en } from '../copy/en';
import { DEPTH, fonts, solidShadow, useTheme } from '../theme';
import { Card, Mascot, Text } from '../ui';

const t = en.workout.summary;

/**
 * The full-bleed violet top of "Workout done": a confetti backdrop, the cheering coach with a trophy and what they say,
 * then the title, the day and the streak pill. Rounded bottom corners, edge to edge (no nav bar above it).
 */
export function DoneHeader({ kind, title, subtitle, line, under, streak, topInset = 22 }: { kind: MascotKind; title: string; subtitle: string; line: string; under: string; streak?: string; topInset?: number }) {
  const { colors } = useTheme();
  const violet = colors.violetDeep;
  return (
    <View style={{ backgroundColor: colors.head, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 20, paddingBottom: 22, paddingTop: topInset, gap: 6, alignItems: 'center', overflow: 'hidden' }}>
      <Svg width="100%" height={300} viewBox="0 0 390 300" preserveAspectRatio="xMinYMin slice" style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
        <Rect x={40} y={70} width={10} height={18} rx={3} fill={colors.lime} transform="rotate(20 45 79)" />
        <Rect x={320} y={60} width={10} height={18} rx={3} fill={colors.coral} transform="rotate(-25 325 69)" />
        <Circle cx={90} cy={180} r={6} fill={colors.sun} />
        <Rect x={300} y={190} width={10} height={18} rx={3} fill={colors.teal} transform="rotate(35 305 199)" />
        <Circle cx={350} cy={130} r={5} fill={colors.lime} />
        <Circle cx={30} cy={140} r={5} fill={colors.onViolet} />
        <Rect x={250} y={40} width={8} height={14} rx={3} fill={colors.onViolet} transform="rotate(10 254 47)" />
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, alignSelf: 'stretch' }}>
        <View style={{ width: 140, height: 146, flexGrow: 0 }}>
          <Mascot kind={kind} mood="cheer" size={140} decorative />
          <Svg width={46} height={46} viewBox="0 0 120 120" style={{ position: 'absolute', right: -6, bottom: 6 }} aria-hidden>
            <Path d="M38 26h44v22a22 22 0 0 1-44 0z" fill={colors.sun} />
            <Path d="M38 32H26v6a12 12 0 0 0 12 12M82 32h12v6a12 12 0 0 1-12 12" fill="none" stroke={colors.sun} strokeWidth={8} strokeLinecap="round" />
            <Rect x={54} y={70} width={12} height={14} fill={colors.sunDeep} />
            <Rect x={40} y={84} width={40} height={14} rx={5} fill={colors.ink} />
          </Svg>
        </View>
        <View
          testID="done-bubble"
          accessibilityLiveRegion="polite"
          style={{ flex: 1, marginBottom: 32, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20, borderBottomLeftRadius: 6, backgroundColor: colors.card, ...solidShadow(violet, DEPTH.card) }}
        >
          <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 17, lineHeight: 21, fontWeight: '900' }}>{line}</Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.label, fontSize: 12, lineHeight: 16, fontWeight: '800', marginTop: 3 }}>{under}</Text>
        </View>
      </View>
      <Text accessibilityRole="header" aria-level={1} style={{ color: colors.onViolet, fontFamily: fonts.title, fontSize: 32, lineHeight: 38, fontWeight: '900', textAlign: 'center' }}>{title}</Text>
      <Text style={{ color: colors.onViolet, opacity: 0.9, fontFamily: fonts.label, fontSize: 15, lineHeight: 20, fontWeight: '800', textAlign: 'center' }}>{subtitle}</Text>
      {streak ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.card, ...solidShadow(violet, DEPTH.button) }}>
          <Svg width={16} height={16} viewBox="0 0 24 24" aria-hidden>
            <Path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z" fill={colors.coral} />
          </Svg>
          <Text style={{ color: colors.coralStrong, fontFamily: fonts.title, fontSize: 14, lineHeight: 19, fontWeight: '900' }}>{streak}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** The four totals of the workout as equal columns; the Best tile is the gold one. */
export function StatTiles({ tiles }: { tiles: readonly { label: string; value: string; highlight?: boolean }[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {tiles.map((tile) => (
        <View
          key={tile.label}
          accessible
          accessibilityLabel={`${tile.label}: ${tile.value}`}
          style={{
            flex: 1,
            minWidth: 0,
            padding: 10,
            borderRadius: 18,
            backgroundColor: tile.highlight ? colors.sunTint : colors.card,
            ...solidShadow(tile.highlight ? colors.sunShadow : colors.cardShadow, DEPTH.button),
          }}
        >
          <Text style={{ color: tile.highlight ? colors.onSun : colors.muted, fontFamily: fonts.label, fontSize: 11, lineHeight: 15, fontWeight: '800' }} aria-hidden>{tile.label}</Text>
          <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 17, lineHeight: 22, fontWeight: '900' }} numberOfLines={1} adjustsFontSizeToFit aria-hidden>{tile.value}</Text>
        </View>
      ))}
    </View>
  );
}

/** Ten segments from lime to coral, filled up to the effort of this workout, with the score and a note. */
export function EffortMeter({ score }: { score: number | null }) {
  const { colors } = useTheme();
  const notes = en.coach.effortNotes;
  const note = score === null ? notes.none : score >= 9 ? notes.max : score >= 7 ? notes.hard : notes.light;
  return (
    <Card style={{ gap: 8, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 16, lineHeight: 21, fontWeight: '900' }}>{t.effortTitle}</Text>
        {score === null ? null : (
          <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 20, lineHeight: 25, fontWeight: '900' }}>
            {score}
            <Text style={{ color: colors.muted, fontFamily: fonts.label, fontSize: 13, fontWeight: '800' }}>{t.outOf}</Text>
          </Text>
        )}
      </View>
      <View
        testID="effort-meter"
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t.effortTitle}
        accessibilityValue={{ min: 0, max: 10, now: score ?? 0 }}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={score ?? 0}
        style={{ flexDirection: 'row', gap: 4 }}
      >
        {colors.effort.map((c, i) => (
          <View key={i} style={{ flex: 1, height: 14, borderRadius: 5, backgroundColor: score !== null && i < score ? c : colors.track }} />
        ))}
      </View>
      <Text style={{ color: colors.muted, fontFamily: fonts.label, fontSize: 12, lineHeight: 16, fontWeight: '800' }}>{note}</Text>
    </Card>
  );
}

/** The 46 pt rating chips in a chunky white card: four equal columns, the chosen one filled violet. */
export function FeelCard({ options, value, onChange }: { options: readonly { value: string; label: string }[]; value: readonly string[]; onChange: (next: string[]) => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: 10, borderRadius: 22, padding: 14, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
      <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 16, lineHeight: 21, fontWeight: '900' }}>{t.feedbackTitle}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {options.map((o) => (
          <FeelChip key={o.value} label={o.label} selected={value.includes(o.value)} onPress={() => onChange(value.includes(o.value) ? [] : [o.value])} />
        ))}
      </View>
    </Card>
  );
}

/** One rating chip: 46 pt tall, equal width, violet when chosen. */
function FeelChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const press = useChunkyPress(DEPTH.button);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={{ flex: 1, minWidth: 0, minHeight: 46, marginBottom: DEPTH.button, transform: [{ translateY: press.translateY }] }}
    >
      <View
        style={{
          flex: 1,
          minHeight: 46,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 4,
          borderRadius: 14,
          backgroundColor: selected ? colors.violet : colors.page,
          ...solidShadow(selected ? colors.violetDeep : colors.divider, press.shadow),
        }}
      >
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: selected ? colors.onViolet : colors.ink, fontFamily: fonts.title, fontSize: 13, lineHeight: 17, fontWeight: '900' }}>{label}</Text>
      </View>
    </Pressable>
  );
}
