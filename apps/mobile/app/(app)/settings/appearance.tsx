import { Animated, Pressable, View } from 'react-native';
import { useCoach } from '../../../src/coach/useCoach';
import { en } from '../../../src/copy/en';
import { useChunkyPress, useFeedback } from '../../../src/motion';
import { DEPTH, MIN_TAP_TARGET, type Palette, palettes, radius, solidShadow, useTheme, useThemePreference } from '../../../src/theme';
import { type ThemePreference } from '../../../src/theme';
import { Icon, Mascot, PageHeader, Screen, Text, type MascotMood, useToast } from '../../../src/ui';

/** The three cards, left to right: Light, Dark, Auto (follow the phone). */
const CARDS: { value: ThemePreference; palette: Palette; split: boolean }[] = [
  { value: 'light', palette: palettes.light as Palette, split: false },
  { value: 'dark', palette: palettes.dark as Palette, split: false },
  { value: 'system', palette: palettes.light as Palette, split: true },
];

const PREVIEW_HEIGHT = 100;
const MASCOT_SIZE = 40;
const PREVIEW_CARD_WIDTH = 14;

/** One little page in a card: background, header bar, two cards and the coach mascot. */
function MiniPreview({ palette, split, selected, kind }: { palette: Palette; split: boolean; selected: boolean; kind: ReturnType<typeof useCoach>['kind'] }) {
  const dark = palette === palettes.dark;
  const halves = split ? [palettes.light as Palette, palettes.dark as Palette] : [palette];
  const tinyCard = (color: string) => (
    <View accessible={false} style={{ width: PREVIEW_CARD_WIDTH, height: 2 * PREVIEW_CARD_WIDTH, borderRadius: 4, backgroundColor: color }} />
  );
  const mood: MascotMood = selected ? 'cheer' : 'happy';
  return (
    <View accessible={false} style={{ height: PREVIEW_HEIGHT, borderRadius: radius.md, overflow: 'hidden', flexDirection: 'row', backgroundColor: palette.background }}>
      {halves.map((half, i) => (
        <View key={i} accessible={false} style={{ flex: 1, backgroundColor: half.background, paddingHorizontal: 6, paddingTop: 6, gap: 5 }}>
          <View accessible={false} style={{ height: 8, borderRadius: 4, backgroundColor: half.head }} />
          <View accessible={false} style={{ flexDirection: 'row', gap: 5 }}>
            {tinyCard(half.card)}
            {tinyCard(half.card)}
          </View>
        </View>
      ))}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 4, alignItems: 'center' }}>
        <Mascot kind={kind} mood={mood} dark={dark} size={MASCOT_SIZE} bob={false} decorative />
      </View>
    </View>
  );
}

function ThemeCard({ value, palette, split, selected, kind, onPress }: { value: ThemePreference; palette: Palette; split: boolean; selected: boolean; kind: ReturnType<typeof useCoach>['kind']; onPress: () => void }) {
  const { colors } = useTheme();
  const feedback = useFeedback();
  const press = useChunkyPress(DEPTH.small);
  const label = en.appearance.options[value];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        feedback('choice');
        onPress();
      }}
      style={{ flex: 1, minHeight: MIN_TAP_TARGET, alignItems: 'stretch' }}
    >
      <Animated.View style={{ transform: [{ translateY: press.translateY }], marginBottom: DEPTH.small }}>
        <View
          style={{
            borderRadius: radius.lg,
            borderWidth: 2.5,
            borderColor: selected ? colors.violet : colors.divider,
            padding: 3,
            backgroundColor: colors.surface,
            ...solidShadow(colors.cardShadow, press.shadow),
          }}
        >
          <MiniPreview palette={palette} split={split} selected={selected} kind={kind} />
          {selected ? (
            <View
              accessible={false}
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 22,
                height: 22,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.accent,
              }}
            >
              <Icon name="checkmark" size={16} color={colors.onAccent} />
            </View>
          ) : null}
        </View>
      </Animated.View>
      <Text variant="bodyStrong" style={{ textAlign: 'center', fontFamily: 'Nunito_800ExtraBold', fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Settings → Appearance: Light, Dark or follow the device, shown as live theme cards. */
export default function AppearanceSettings() {
  const appearance = useThemePreference();
  const { spacing } = useTheme();
  const coach = useCoach();
  const toast = useToast();

  const pick = (value: ThemePreference) => {
    if (value === appearance.preference) return;
    appearance.setPreference(value);
    toast.show(en.appearance.toast[value], 'coach', { mascot: coach.kind });
  };

  return (
    <Screen variant="reading">
      <PageHeader title={en.appearance.title} />
      <Text tone="muted">{en.appearance.body}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={en.appearance.group} style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
        {CARDS.map((card) => (
          <ThemeCard
            key={card.value}
            value={card.value}
            palette={card.palette}
            split={card.split}
            selected={appearance.preference === card.value}
            kind={coach.kind}
            onPress={() => pick(card.value)}
          />
        ))}
      </View>
    </Screen>
  );
}
