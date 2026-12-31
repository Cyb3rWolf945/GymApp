import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { formatRest, restFraction } from '@gymapp/shared';
import { en } from '../copy/en';
import { solidShadow, useTheme } from '../theme';
import { Text } from '../ui';

const SIZE = 44;
const STROKE = 6;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** The rest timer as the compact sky-blue bar of the mockup: ring, "Breathe. Rest", +30 s and Skip. */
export function RestBar({ left, total, onAdd, onSkip }: { left: number; total: number; onAdd: () => void; onSkip: () => void }) {
  const { colors } = useTheme();
  const f = restFraction(left, total);
  return (
    <View testID="rest-bar" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.skyTint, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Svg width={SIZE} height={SIZE} aria-hidden>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.skyShadow} strokeWidth={STROKE} fill="none" />
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.sky} strokeWidth={STROKE} fill="none" strokeLinecap="round" strokeDasharray={`${C} ${C}`} strokeDashoffset={C * (1 - f)} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
      </Svg>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 12, fontFamily: 'Nunito_800ExtraBold', color: colors.skyDeep }}>{en.workout.restBreathe}</Text>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 22, lineHeight: 24, fontFamily: 'Nunito_900Black', color: colors.skyDeep }}>{formatRest(left)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={en.workout.restMore}
        onPress={onAdd}
        style={[{ height: 48, paddingHorizontal: 12, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }, solidShadow(colors.skyShadow, 4)]}
      >
        <Text style={{ fontSize: 14, fontFamily: 'Nunito_900Black', color: colors.skyDeep }}>{en.workout.restMore}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={en.workout.skipRest}
        onPress={onSkip}
        style={[{ height: 48, paddingHorizontal: 14, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.skyDeep }, solidShadow(colors.skyDeep, 4)]}
      >
        <Text style={{ fontSize: 14, fontFamily: 'Nunito_900Black', color: colors.onViolet }}>{en.workout.skipRest}</Text>
      </Pressable>
    </View>
  );
}
