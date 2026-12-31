import { Pressable, View } from 'react-native';
import type { ThemePreference } from '../theme';
import { palettes, solidShadow, useTheme } from '../theme';
import { Mascot, Text } from '../ui';

/** The compact Light / Dark / Auto card of the Settings mockup: a small preview with the coach in it. */
export function ThemeMiniCard({ value, label, accessibilityLabel, selected, kind, onPress }: { value: ThemePreference; label: string; accessibilityLabel?: string; selected: boolean; kind: ReturnType<typeof import('../coach/useCoach').useCoach>['kind']; onPress: () => void }) {
  const { colors } = useTheme();
  const dark = value === 'dark';
  const bg = dark ? palettes.dark.background : palettes.light.background;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={{ flex: 1, minWidth: 0, gap: 6 }}
    >
      <View
        style={[
          { height: 62, borderRadius: 16, borderWidth: 3, borderColor: selected ? colors.violet : colors.divider, backgroundColor: colors.card, padding: 3 },
          solidShadow(selected ? colors.violetShadow : colors.cardShadow, 3),
        ]}
      >
        <View style={{ flex: 1, borderRadius: 11, overflow: 'hidden', backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          {value === 'system' ? (
            <>
              <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: palettes.light.background }} />
              <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%', backgroundColor: palettes.dark.background }} />
            </>
          ) : null}
          <Mascot kind={kind} mood={selected ? 'cheer' : 'happy'} dark={dark} size={38} bob={false} decorative />
        </View>
      </View>
      <Text style={{ textAlign: 'center', fontSize: 13, fontFamily: 'Nunito_900Black', color: colors.ink }}>{label}</Text>
    </Pressable>
  );
}
