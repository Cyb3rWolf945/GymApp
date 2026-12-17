import { useEffect, useState } from 'react';
import { EDIT_LIMITS, validExerciseEdit } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { en } from '../copy/en';
import type { PlanData } from '../home/usePlanData';
import { useTheme } from '../theme';
import { Button, Card, Stepper, Text, useToast } from '../ui';
import { deleteExerciseEdit, saveExerciseEdit } from './api';

const s = en.exercise.edit;

interface Props {
  slug: string;
  dayIndex: number;
  /** What the plan has now (after swaps and earlier edits). */
  current: { sets: number; repsMin: number; repsMax: number };
  data: PlanData;
  /** Called after a change is saved or undone, so the plan reloads. */
  onChanged: () => void;
}

/** "Change sets and reps": steppers inside the plan's own limits, one Save, and Undo on the toast. */
export function EditSetsReps({ slug, dayIndex, current, data, onChanged }: Props) {
  const { user } = useAuth();
  const toast = useToast();
  const { spacing } = useTheme();
  const [sets, setSets] = useState(current.sets);
  const [repsMin, setRepsMin] = useState(current.repsMin);
  const [repsMax, setRepsMax] = useState(current.repsMax);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  // Follow the plan when it reloads (after saving, or an Undo).
  useEffect(() => {
    setSets(current.sets);
    setRepsMin(current.repsMin);
    setRepsMax(current.repsMax);
  }, [current.sets, current.repsMin, current.repsMax]);

  const changed = sets !== current.sets || repsMin !== current.repsMin || repsMax !== current.repsMax;
  const save = async () => {
    if (!user || !changed || !validExerciseEdit(sets, repsMin, repsMax)) return;
    setBusy(true);
    setError(false);
    const before = { ...current };
    const id = await saveExerciseEdit(user.id, data.workoutJobId, dayIndex, slug, sets, repsMin, repsMax);
    setBusy(false);
    if (!id) return setError(true);
    onChanged();
    toast.show(s.saved, 'success', {
      action: {
        label: s.undo,
        onPress: () => {
          // Undo removes this edit; if an earlier one exists the exercise goes back to that, otherwise to the generated values.
          void deleteExerciseEdit(id).then((ok) => {
            if (ok) onChanged();
            else void saveExerciseEdit(user.id, data.workoutJobId, dayIndex, slug, before.sets, before.repsMin, before.repsMax).then(() => onChanged());
          });
        },
      },
    });
  };

  return (
    <Card style={{ gap: spacing.md }} testID="edit-sets-reps">
      <Text variant="heading">{s.title}</Text>
      <Text tone="muted">{s.body}</Text>
      <Stepper wheel label={s.sets} value={sets} step={1} min={EDIT_LIMITS.sets.min} max={EDIT_LIMITS.sets.max} onChange={setSets} />
      <Stepper wheel label={s.repsFrom} value={repsMin} step={1} min={EDIT_LIMITS.reps.min} max={repsMax} onChange={setRepsMin} />
      <Stepper wheel label={s.repsTo} value={repsMax} step={1} min={repsMin} max={EDIT_LIMITS.reps.max} onChange={setRepsMax} />
      {error ? <Text tone="danger" accessibilityRole="alert">{s.error}</Text> : null}
      <Button label={s.save} loading={busy} disabled={!changed} onPress={() => void save()} />
    </Card>
  );
}
