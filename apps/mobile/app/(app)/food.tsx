import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  type FoodLog, type MealSlot, MEAL_SLOTS, WorkoutPlanSchema, dayProgress, groupBySlot, localDayRange, logRow, recentFoods, scheduleFor, slotForHour, weekdayOf,
} from '@gymapp/shared';
import { en } from '../../src/copy/en';
import { type IngredientHit, addFoodLogs, deleteFoodLog, fetchFoodLogs, fetchRecentFoodLogs, searchIngredients } from '../../src/food/api';
import { useMealLogged } from '../../src/quicklog/mealLogged';
import { PlanDataProvider, usePlanData } from '../../src/home/usePlanData';
import { FocusFade, animateListChange, useReducedMotion } from '../../src/motion';
import { useTheme } from '../../src/theme';
import { BottomSheet, Button, Card, Chip, EmptyState, ListItem, PageHeader, ProgressRing, Screen, SearchField, StatTile, Text, TextField, useToast } from '../../src/ui';

const f = en.food;

/** Today's kcal target (training or rest day) when the profile has one. */
function useTodayTarget(): { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null } {
  const { state } = usePlanData();
  return useMemo(() => {
    const none = { kcal: null, protein: null, carbs: null, fat: null };
    if (state.status !== 'ready' || !state.data.targets) return none;
    const w = WorkoutPlanSchema.safeParse((state.data.workoutResult as { plan?: unknown } | null)?.plan);
    const days = w.success ? w.data.days.length : 0;
    const training = scheduleFor(days, state.data.preferredDays, state.data.workoutSchedule).includes(weekdayOf(new Date()));
    const t = state.data.targets[training ? 'training' : 'rest'];
    return { kcal: t.kcal, protein: t.proteinG, carbs: t.carbsG, fat: t.fatG };
  }, [state]);
}

function FoodTracker() {
  const { spacing } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const reduced = useReducedMotion();
  const target = useTodayTarget();
  const [logs, setLogs] = useState<FoodLog[] | null>(null);
  const [recent, setRecent] = useState<FoodLog[]>([]);
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState(false);

  const load = useCallback(async () => {
    try {
      const { from, to } = localDayRange(new Date());
      const [today, lately] = await Promise.all([fetchFoodLogs(from, to), fetchRecentFoodLogs(new Date(Date.now() - 30 * 86_400_000).toISOString())]);
      setLogs(today);
      setRecent(lately);
      setFailed(false);
    } catch {
      setFailed(true);
      setLogs((l) => l ?? []);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const progress = useMemo(() => dayProgress(logs ?? [], target.kcal), [logs, target.kcal]);
  const groups = useMemo(() => groupBySlot(logs ?? []), [logs]);
  const n = (v: number) => String(Math.round(v));

  const remove = async (l: FoodLog) => {
    if (!(await deleteFoodLog(l.id))) return toast.show(f.removeError, 'error');
    animateListChange(reduced);
    void load();
    toast.show(f.removed(l.name), 'info', {
      action: {
        label: f.undo,
        onPress: () => {
          void addFoodLogs([{ logged_at: l.logged_at, meal_slot: l.meal_slot, source: l.source, name: l.name, grams: l.grams, kcal: l.kcal, protein_g: l.protein_g, carbs_g: l.carbs_g, fat_g: l.fat_g, food_ref: l.food_ref }]).then(() => load());
        },
      },
    });
  };

  return (
    <Screen variant="reading" onRefresh={load}>
      <PageHeader title={f.title} />
      {failed ? <EmptyState kind="error" title={f.loadError} actionLabel={en.common.retry} onAction={() => void load()} /> : null}
      {logs !== null && !failed ? (
        <>
          <Card style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
              <ProgressRing value={progress.eaten.kcal} goal={target.kcal ?? 0} label={target.kcal ? f.ringLabel(Math.round(progress.eaten.kcal), Math.round(target.kcal)) : f.ringLabelNoTarget(Math.round(progress.eaten.kcal))} size={112}>
                <Text variant="heading">{target.kcal ? `${Math.round(progress.fraction * 100)}%` : n(progress.eaten.kcal)}</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: spacing.sm }}>
                <View>
                  <Text variant="caption" tone="muted">{f.eaten}</Text>
                  <Text variant="title">{`${n(progress.eaten.kcal)} kcal`}</Text>
                </View>
                {progress.kcalLeft !== null ? (
                  <View>
                    <Text variant="caption" tone="muted">{f.left}</Text>
                    <Text variant="title">{`${n(progress.kcalLeft)} kcal`}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <StatTile compact label={en.plan.preview.protein} value={n(progress.eaten.proteinG)} unit="g" hint={target.protein ? `of ${target.protein} g` : undefined} />
              <StatTile compact label={en.plan.preview.carbs} value={n(progress.eaten.carbsG)} unit="g" hint={target.carbs ? `of ${target.carbs} g` : undefined} />
              <StatTile compact label={en.plan.preview.fat} value={n(progress.eaten.fatG)} unit="g" hint={target.fat ? `of ${target.fat} g` : undefined} />
            </View>
          </Card>

          <Button label={f.add} onPress={() => setSheet(true)} />
          <Button label={f.scanCta} variant="secondary" onPress={() => router.push('/scan')} />
          <Button label={f.photoCta} variant="secondary" onPress={() => router.push('/scan-photo')} />

          {groups.length === 0 ? (
            <EmptyState kind="meals" title={f.emptyTitle} body={f.emptyBody} />
          ) : (
            groups.map((g) => (
              <Card key={g.slot} style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <Text variant="heading">{f.slots[g.slot]}</Text>
                  <Text variant="small" tone="muted">{`${n(g.total.kcal)} kcal`}</Text>
                </View>
                {g.logs.map((l) => (
                  <ListItem key={l.id} title={l.name} subtitle={f.rowDetail(l.grams, l.kcal)} trailingAction={{ label: f.remove, onPress: () => void remove(l) }} menu={[{ label: f.remove, destructive: true, onPress: () => void remove(l) }]} />
                ))}
              </Card>
            ))
          )}
        </>
      ) : null}

      <AddFoodSheet visible={sheet} recent={recentFoods(recent)} onClose={() => setSheet(false)} onSaved={() => void load()} />
    </Screen>
  );
}

/** The sheet to add food by hand: pick a meal, search the catalogue (or take one eaten lately), say how many grams, log it. */
function AddFoodSheet({ visible, recent, onClose, onSaved }: { visible: boolean; recent: FoodLog[]; onClose: () => void; onSaved: () => void }) {
  const { spacing } = useTheme();
  const mealLogged = useMealLogged();
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()));
  const [text, setText] = useState('');
  const [hits, setHits] = useState<IngredientHit[] | null>(null);
  const [picked, setPicked] = useState<IngredientHit | null>(null);
  const [gramsText, setGramsText] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) setSlot(slotForHour(new Date().getHours()));
  }, [visible]);
  useEffect(() => {
    let active = true;
    if (text.trim().length < 2) {
      setHits(null);
      return;
    }
    const id = setTimeout(() => void searchIngredients(text).then((h) => active && setHits(h), () => active && setHits([])), 200);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [text]);

  const reset = () => {
    setText('');
    setHits(null);
    setPicked(null);
    setGramsText('100');
    setError(null);
  };
  const close = () => {
    reset();
    onClose();
  };
  const grams = Number(gramsText.replace(',', '.'));

  const save = async () => {
    if (!picked) return;
    const row = logRow({ name: picked.name, grams, slot, source: 'manual', per100: picked.per100, foodRef: picked.name });
    if (!row) return setError(f.gramsError);
    setSaving(true);
    const ids = await addFoodLogs([row]);
    setSaving(false);
    if (!ids) return setError(f.saveError);
    mealLogged(f.logged(picked.name), ids, onSaved);
    close();
  };

  const logAgain = async (l: FoodLog) => {
    setSaving(true);
    const ids = await addFoodLogs([{ meal_slot: slot, source: l.source, name: l.name, grams: l.grams, kcal: l.kcal, protein_g: l.protein_g, carbs_g: l.carbs_g, fat_g: l.fat_g, food_ref: l.food_ref }]);
    setSaving(false);
    if (!ids) return setError(f.saveError);
    mealLogged(f.logged(l.name), ids, onSaved);
    close();
  };

  return (
    <BottomSheet visible={visible} onClose={close} title={f.sheetTitle} closeLabel={en.common.close}>
      <Text variant="bodyStrong">{f.meal}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {MEAL_SLOTS.map((s) => (
          <Chip key={s} label={f.slots[s]} selected={slot === s} onPress={() => setSlot(s)} />
        ))}
      </View>
      {picked ? (
        <>
          <Text variant="heading">{picked.name}</Text>
          <TextField value={gramsText} onChangeText={setGramsText} keyboardType="decimal-pad" accessibilityLabel={f.grams} placeholder={f.grams} style={{ minHeight: 52 }} />
          {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
          <Button label={f.logIt(picked.name, Number.isFinite(grams) ? grams : 0)} loading={saving} onPress={() => void save()} />
          <Button label={en.common.back} variant="ghost" onPress={() => { setPicked(null); setError(null); }} />
        </>
      ) : (
        <>
          <SearchField value={text} onChangeText={setText} accessibilityLabel={f.searchLabel} placeholder={f.searchPlaceholder} />
          {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
          {hits !== null && hits.length === 0 ? <Text tone="muted">{f.noResults}</Text> : null}
          {hits?.map((h) => (
            <ListItem key={h.id} title={h.name} subtitle={`${h.per100.kcal} kcal per 100 g`} onPress={() => setPicked(h)} />
          ))}
          {hits === null && recent.length > 0 ? (
            <>
              <Text variant="bodyStrong">{f.recent}</Text>
              {recent.map((l) => (
                <ListItem key={l.id} title={l.name} subtitle={f.rowDetail(l.grams, l.kcal)} onPress={() => void logAgain(l)} />
              ))}
            </>
          ) : null}
        </>
      )}
    </BottomSheet>
  );
}

/** Outside the tabs, so it brings its own plan data (for today's target); the tracker works without a plan. */
export default function FoodScreen() {
  return (
    <PlanDataProvider>
      <FocusFade>
        <FoodTracker />
      </FocusFade>
    </PlanDataProvider>
  );
}
