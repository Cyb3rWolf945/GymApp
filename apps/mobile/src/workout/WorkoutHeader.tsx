import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatRest } from '@gymapp/shared';
import { en } from '../copy/en';
import { solidShadow, useTheme } from '../theme';
import { Icon, Text } from '../ui';

interface Props {
  /** "Upper Push · exercise 2 of 6". */
  title: string;
  /** How many exercises are done, 0-based position of the one in progress. */
  current: number;
  total: number;
  startedAt: string;
  onBack: () => void;
}

/** The top of the live workout: back, which exercise, its segments and the running clock, as in the mockup. */
export function WorkoutHeader({ title, current, total, startedAt, onBack }: Props) {
  const { colors, spacing } = useTheme();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en.common.back}
          onPress={onBack}
          style={[{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }, solidShadow(colors.cardShadow, 4)]}
        >
          <Icon name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Text style={{ fontSize: 13, fontFamily: 'Nunito_800ExtraBold', color: colors.muted }} numberOfLines={1}>{title}</Text>
          <View aria-hidden style={{ flexDirection: 'row', gap: 5 }}>
            {Array.from({ length: total }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < current || current >= total ? colors.lime : i === current ? colors.violet : colors.track }} />
            ))}
          </View>
        </View>
        <View accessible accessibilityRole="timer" accessibilityLabel={`${elapsed} seconds`} style={{ height: 36, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink }}>
          <Text style={{ fontSize: 14, fontFamily: 'Nunito_900Black', color: colors.background }}>{formatRest(elapsed)}</Text>
        </View>
      </View>
    </View>
  );
}
