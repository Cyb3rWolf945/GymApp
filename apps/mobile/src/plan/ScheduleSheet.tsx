import { useState } from 'react';
import { View } from 'react-native';
import { WEEKDAYS, WEEKDAY_LABELS, type Weekday, moveWorkout, restWeekdays, scheduleFor } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { en } from '../copy/en';
import type { PlanData } from '../home/usePlanData';
import { useTheme } from '../theme';
import { BottomSheet, Chip, Text, useToast } from '../ui';
import { saveWorkoutSchedule } from './api';

const s = en.home.schedule;

interface Props {
  visible: boolean;
  onClose: () => void;
  data: PlanData;
  dayNames: readonly string[];
  /** Called after a change is saved (or undone), so the plan reloads. */
  onChanged: () => void;
}

/** "Edit schedule": pick the weekday of each workout. A taken weekday swaps with the workout on it; the others are rest days. */
export function ScheduleSheet({ visible, onClose, data, dayNames, onChanged }: Props) {
  const { user } = useAuth();
  const toast = useToast();
  const { spacing } = useTheme();
  const [busy, setBusy] = useState(false);
  const schedule = scheduleFor(dayNames.length, data.preferredDays, data.workoutSchedule);

  const save = async (next: Weekday[]): Promise<boolean> => {
    if (!user) return false;
    setBusy(true);
    const ok = await saveWorkoutSchedule(user.id, next);
    setBusy(false);
    if (ok) onChanged();
    else toast.show(s.saveError, 'error');
    return ok;
  };

  const move = async (dayIndex: number, to: Weekday) => {
    if (busy || schedule[dayIndex] === to) return;
    const before = schedule;
    const ok = await save(moveWorkout(before, dayIndex, to));
    if (ok) {
      // Close the sheet so the toast and its Undo button are not behind the backdrop.
      onClose();
      toast.show(s.done, 'success', { action: { label: s.undo, onPress: () => void save(before) } });
    }
  };

  const rest = restWeekdays(schedule).map((d) => WEEKDAY_LABELS[d]).join(', ');
  return (
    <BottomSheet visible={visible} onClose={onClose} title={s.title} closeLabel={en.common.close} dialogFrom="medium" tall>
      <View style={{ gap: spacing.lg }}>
        <Text tone="muted">{s.body}</Text>
        {dayNames.map((name, i) => (
          <View key={`${name}-${i}`} testID={`schedule-day-${i}`} style={{ gap: spacing.sm }}>
            <Text variant="bodyStrong">{name}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {WEEKDAYS.map((d) => (
                <Chip key={d} label={s.short[d]} selected={schedule[i] === d} disabled={busy} onPress={() => void move(i, d)} />
              ))}
            </View>
          </View>
        ))}
        <Text testID="schedule-rest" tone="muted">{rest ? s.rest(rest) : s.noRest}</Text>
      </View>
    </BottomSheet>
  );
}
