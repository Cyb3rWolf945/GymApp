import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { type WeekChip, WEEKDAY_LABELS } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

const SIZE = 44;

/**
 * A row of seven round weekday chips. A done day is filled with a check, a planned day is outlined, a missed day is dimmed and
 * a rest day is faint. Today wears a ring that fills with the share of the week's workouts done (`progress`).
 */
export function DayChips({ chips, progress = 0 }: { chips: readonly WeekChip[]; progress?: number }) {
  const { colors, spacing } = useTheme();
  const t = en.home.week;
  const stroke = 3;
  const r = (SIZE - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View accessibilityRole="list" style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs }}>
      {chips.map((chip) => {
        const full = WEEKDAY_LABELS[chip.day];
        const done = chip.state === 'done';
        const text = done ? colors.onAccent : chip.state === 'planned' ? colors.text : colors.muted;
        return (
          <View key={chip.day} accessible accessibilityRole="text" accessibilityLabel={`${full}: ${t[chip.state]}${chip.today ? `, ${t.today}` : ''}`} style={{ alignItems: 'center', gap: spacing.xs, opacity: chip.state === 'rest' ? 0.6 : 1 }}>
            <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.accent : chip.state === 'planned' ? colors.surfaceAlt : 'transparent', borderWidth: chip.today ? 0 : 1, borderColor: chip.state === 'planned' ? colors.border : colors.divider }}>
              {chip.today ? (
                <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }} aria-hidden>
                  <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
                  {progress > 0 ? <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={colors.accentText} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${progress * c} ${c}`} /> : null}
                </Svg>
              ) : null}
              {done ? <Icon name="checkmark" size={20} color={text} /> : <Text variant="small" style={{ color: text }} aria-hidden>{full.slice(0, 1)}</Text>}
            </View>
            <Text variant="caption" tone="muted" aria-hidden>{full.slice(0, 3)}</Text>
          </View>
        );
      })}
    </View>
  );
}
