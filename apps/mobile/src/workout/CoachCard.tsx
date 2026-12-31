import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { type MascotKind, parseSteps, type ReactionMood } from '@gymapp/shared';
import { en } from '../copy/en';
import { supabase } from '../supabase';
import { solidShadow, useTheme } from '../theme';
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
  const { colors } = useTheme();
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
    <View
      testID="coach-card"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
        paddingLeft: 6,
        paddingRight: 14,
        borderRadius: 26,
        backgroundColor: colors.head,
        overflow: 'hidden',
      }}
    >
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', right: -40, bottom: -60 }}>
        <Svg width={150} height={150}>
          <Circle cx={75} cy={75} r={70} fill={colors.headCircle} />
        </Svg>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.tipFor(en.coach.mascots[kind].name)}
        onPress={() => setTip((v) => (v === null ? 0 : v + 1))}
        style={{ width: 88, flex: undefined, alignItems: 'center', justifyContent: 'center' }}
      >
        <Mascot kind={kind} mood={tip === null ? mood : 'think'} size={88} decorative />
      </Pressable>
      <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text variant="title" numberOfLines={1} style={{ color: colors.onViolet, fontSize: 22, fontWeight: '900', lineHeight: 23, flexShrink: 1 }}>
            {name}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.info}
            onPress={onInfo}
            hitSlop={8}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="small" style={{ color: colors.onViolet, fontWeight: '900', textDecorationLine: 'underline' }}>
              {t.how}
            </Text>
          </Pressable>
        </View>
        <View
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: colors.card,
            borderRadius: 16,
            borderBottomLeftRadius: 4,
            paddingHorizontal: 10,
            paddingVertical: 8,
            ...solidShadow(colors.violetDeep, 4),
          }}
        >
          <Text testID="coach-line" variant="bodyStrong">{said}</Text>
        </View>
      </View>
    </View>
  );
}
