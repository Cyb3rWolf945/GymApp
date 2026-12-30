import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { type MascotKind, parseSteps, type ReactionMood } from '@gymapp/shared';
import { en } from '../copy/en';
import { supabase } from '../supabase';
import { useTheme } from '../theme';
import { Mascot, Text } from '../ui';

interface Props {
  kind: MascotKind;
  slug: string;
  name: string;
  mood: ReactionMood;
  line: string;
  onInfo: () => void;
}

/** The exercise with its coach: the mascot reacts in a bubble to every set; tapping the mascot gives a form tip. */
export function CoachCard({ kind, slug, name, mood, line, onInfo }: Props) {
  const { colors, radius, spacing } = useTheme();
  const t = en.workout;
  const [tips, setTips] = useState<readonly string[]>(en.coach.formTips);
  const [tip, setTip] = useState<number | null>(null);
  // The exercise's own steps make the tips; the general ones stand in while loading or without any.
  useEffect(() => {
    let on = true;
    setTips(en.coach.formTips);
    void supabase
      .from('exercises')
      .select('instructions')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => {
        const steps = parseSteps((data as { instructions?: string | null } | null)?.instructions);
        if (on && steps.length > 0) setTips(steps);
      });
    return () => {
      on = false;
    };
  }, [slug]);
  // A new reaction (another set, another number) takes the bubble back from the tip.
  useEffect(() => setTip(null), [slug, line]);
  const said = tip === null ? line : tips[tip % tips.length];
  return (
    <View testID="coach-card" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.xl, backgroundColor: colors.head, overflow: 'hidden' }}>
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', right: -40, bottom: -60 }}>
        <Svg width={150} height={150}>
          <Circle cx={75} cy={75} r={70} fill={colors.headCircle} />
        </Svg>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t.tipFor(en.coach.mascots[kind].name)} onPress={() => setTip((v) => (v === null ? 0 : v + 1))}>
        <Mascot kind={kind} mood={tip === null ? mood : 'think'} size={84} decorative />
      </Pressable>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Text variant="title" style={{ color: colors.onViolet }}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.info} onPress={onInfo} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Text variant="small" style={{ color: colors.onViolet, textDecorationLine: 'underline' }}>{t.info}</Text>
        </Pressable>
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.card, borderRadius: radius.lg, borderBottomLeftRadius: 4, padding: spacing.sm }}>
          <Text testID="coach-line" variant="bodyStrong">{said}</Text>
        </View>
      </View>
    </View>
  );
}
