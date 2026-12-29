import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { COACH_STYLES, type CoachStyle, coachMascot } from '@gymapp/shared';
import { useCoach } from '../../../src/coach/useCoach';
import { en } from '../../../src/copy/en';
import { useChunkyPress, useFeedback } from '../../../src/motion';
import { DEPTH, type Palette, solidShadow, useTheme } from '../../../src/theme';
import { Button, Mascot, PageHeader, Screen, Text, useToast } from '../../../src/ui';
import { segmentStep } from '../../../src/ui/designLogic';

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

/** Settings → Coach: pick who coaches you. The pick saves at once, and the coach cheers. */
export default function CoachSettings() {
  const coach = useCoach();
  const toast = useToast();
  const { colors, radius, spacing } = useTheme();
  const [coachError, setCoachError] = useState(false);
  const [cheering, setCheering] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const name = en.coach.mascots[coach.kind].name;
  const pick = (next: CoachStyle) => {
    setCoachError(false);
    clearTimeout(timer.current);
    setCheering(true);
    timer.current = setTimeout(() => setCheering(false), CHEER_MS);
    if (next === coach.style) return;
    void coach.save(next).then((ok) => (ok ? toast.show(en.coach.saved, 'success') : setCoachError(true)));
  };
  return (
    <Screen variant="reading" footer={<Button label={en.coach.pick(name)} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />}>
      <PageHeader title={en.coach.pickerTitle} />
      <Text tone="muted">{en.coach.pickerBody}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl, backgroundColor: tones(colors)[coach.style].tint }}>
        <Mascot kind={coach.kind} mood={cheering ? 'cheer' : 'happy'} size={140} />
        <View accessibilityLiveRegion="polite" style={{ flex: 1, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.card, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
          <Text variant="bodyStrong">{en.coach.mascots[coach.kind].line}</Text>
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={en.coach.pickerLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {CARDS.map((style, i) => (
          <CoachCard key={style} style={style} selected={coach.style === style} onPress={() => pick(style)} onStep={(dir) => pick(CARDS[segmentStep(COACH_STYLES.length, i, dir)])} />
        ))}
      </View>
      <Text variant="small" tone="muted">{en.coach.styles[coach.style].example}</Text>
      <Text variant="small" tone="muted">{en.coach.settingsBody}</Text>
      {coachError ? <Text tone="danger" accessibilityRole="alert">{en.coach.error}</Text> : null}
    </Screen>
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
