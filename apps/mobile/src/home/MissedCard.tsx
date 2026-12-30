import { View } from 'react-native';
import type { MascotKind, WeekChip } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Button, Card, Mascot, Text } from '../ui';

interface Props {
  kind: MascotKind;
  dayName: string;
  weekday: string;
  /** The day the workout would move to ("Saturday", "today"), or null when the week has no free day left. */
  moveTo: string | null;
  /** The streak this miss ended, in days. */
  endedStreak: number;
  chips: readonly WeekChip[];
  onMove: () => void;
  onSkip: () => void;
}

/** A workout that did not happen: the sad mascot, the week at a glance, and two ways on. No guilt. */
export function MissedCard({ kind, dayName, weekday, moveTo, endedStreak, chips, onMove, onSkip }: Props) {
  const { colors, radius, spacing } = useTheme();
  const t = en.home.missed;
  const count = (state: WeekChip['state']) => chips.filter((c) => c.state === state).length;
  const segments = chips.filter((c) => c.state !== 'rest');
  const fill = { done: colors.lime, missed: colors.missed.stripe, planned: colors.track, rest: colors.track } as const;
  return (
    <Card style={{ gap: spacing.md, borderWidth: 2.5, borderColor: colors.missed.border }}>
      <View testID="missed-card" style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <View style={{ width: 60, height: 60, borderRadius: radius.lg, backgroundColor: colors.missed.tile, alignItems: 'center', justifyContent: 'center' }}>
          <Mascot kind={kind} mood="sad" size={52} bob={false} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" style={{ color: colors.missed.title }}>{t.title(dayName, weekday)}</Text>
          <Text variant="small" tone="muted">{endedStreak > 1 ? t.streakEnded(endedStreak) : t.body}</Text>
        </View>
      </View>
      <View style={{ gap: spacing.xs }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: spacing.xs }}>
          {segments.map((c) => (
            <View key={c.day} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: fill[c.state] }} />
          ))}
        </View>
        <Text variant="caption" tone="muted">{t.summary(count('done'), count('missed'), count('planned'))}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {moveTo ? <View style={{ flexGrow: 1 }}><Button label={t.move(dayName, moveTo)} variant="secondary" onPress={onMove} /></View> : null}
        <Button label={t.skip} variant="ghost" onPress={onSkip} />
      </View>
    </Card>
  );
}
