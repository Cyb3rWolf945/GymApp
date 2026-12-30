import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { type CoachStyle, coachMascot } from '@gymapp/shared';
import { en } from '../copy/en';
import { useChunkyPress, useFeedback } from '../motion';
import { DEPTH, type Palette, solidShadow, useTheme } from '../theme';
import { Mascot, Text } from '../ui';
import { segmentStep } from '../ui/designLogic';

/** How long the stage mascot cheers after a pick (ms). */
const CHEER_MS = 900;

/** The card order of the design (Kett, Drop, Blaze, Iron). */
const CARDS: readonly CoachStyle[] = ['friendly', 'calm', 'hype', 'direct'];

const tones = (c: Palette): Record<CoachStyle, { tint: string; edge: string }> => ({
  friendly: { tint: c.violetTint, edge: c.violet },
  calm: { tint: c.skyTint, edge: c.skyDeep },
  hype: { tint: c.coralTint, edge: c.coralDeep },
  direct: { tint: c.track, edge: c.ink },
});

/** The stage mascot with its line over the 2×2 coach cards (Settings and the quiz). A pick makes the coach cheer. */
export function CoachPicker({ style, onPick }: { style: CoachStyle; onPick: (next: CoachStyle) => void }) {
  const { colors, radius, spacing } = useTheme();
  const [cheering, setCheering] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const kind = coachMascot(style);
  const pick = (next: CoachStyle) => {
    clearTimeout(timer.current);
    setCheering(true);
    timer.current = setTimeout(() => setCheering(false), CHEER_MS);
    onPick(next);
  };
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl, backgroundColor: tones(colors)[style].tint }}>
        <Mascot kind={kind} mood={cheering ? 'cheer' : 'happy'} size={140} />
        <View accessibilityLiveRegion="polite" style={{ flex: 1, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.card, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
          <Text variant="bodyStrong">{en.coach.mascots[kind].line}</Text>
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={en.coach.pickerLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {CARDS.map((s, i) => (
          <CoachCard key={s} style={s} selected={style === s} onPress={() => pick(s)} onStep={(dir) => pick(CARDS[segmentStep(CARDS.length, i, dir)])} />
        ))}
      </View>
    </>
  );
}

function CoachCard({ style, selected, onPress, onStep }: { style: CoachStyle; selected: boolean; onPress: () => void; onStep: (dir: 1 | -1) => void }) {
  const { colors, radius, spacing } = useTheme();
  const press = useChunkyPress(DEPTH.button);
  const feedback = useFeedback();
  const kind = coachMascot(style);
  const { tint, edge } = tones(colors)[style];
  const name = en.coach.mascots[kind].name;
  const label = en.coach.styles[style].label;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${name}, ${label}`}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        feedback('choice');
        onPress();
      }}
      // @ts-expect-error web-only keyboard handling: arrows move the choice, like a native radio group
      onKeyDown={(e: { key: string; preventDefault: () => void }) => {
        const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        onStep(dir);
      }}
      style={{ flexBasis: '45%', flexGrow: 1 }}
    >
      <Animated.View style={{ minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.lg, borderWidth: 3, borderColor: selected ? edge : 'transparent', backgroundColor: selected ? tint : colors.card, marginBottom: DEPTH.button, transform: [{ translateY: press.translateY }], ...solidShadow(selected ? edge : colors.cardShadow, press.shadow) }}>
        <Mascot kind={kind} size={52} bob={false} decorative />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{name}</Text>
          <Text variant="caption" tone="muted">{label}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
