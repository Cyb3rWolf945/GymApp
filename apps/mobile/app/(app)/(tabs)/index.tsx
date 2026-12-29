import { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { INLINE_OPTIONS, type MealOption, type Weekday, baseSlug, NutritionPlanSchema, WEEKDAY_LABELS, WorkoutPlanSchema, buildToday, scheduleFor, weekChips, weekProgress, weekStartKey, clearEatenSlot, dateKey, mealKind, mealProgress, pickLine, seedOf, toggleEaten, usedStarterPlan } from '@gymapp/shared';
import { trackEvent } from '../../../src/analytics/track';
import { useAuth } from '../../../src/auth/AuthProvider';
import { useCoachStyle } from '../../../src/coach/useCoachStyle';
import { PastDueBanner } from '../../../src/billing/PastDueBanner';
import { finishedWeekdays } from '../../../src/checkin/api';
import { WeeklyCheckinCard } from '../../../src/checkin/WeeklyCheckinCard';
import { WeeklyChangesCard } from '../../../src/plan/WeeklyChangesCard';
import { PlanOutdatedCard } from '../../../src/profile/PlanOutdatedCard';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { loadEaten, saveEaten } from '../../../src/home/eaten';
import { MealOptions } from '../../../src/home/MealOptions';
import { newRowId, slotOptions, useOptionSources } from '../../../src/home/useMealOptions';
import { deleteMealSwap, recordMealSwapOrQueue } from '../../../src/plan/api';
import { cancelQueuedSwap } from '../../../src/plan/mealSwapQueue';
import { WorkoutHero } from '../../../src/home/WorkoutHero';
import { PlanGate } from '../../../src/home/PlanGate';
import { type PlanData, usePlanData } from '../../../src/home/usePlanData';
import { startInput } from '../../../src/nav/todayWorkout';
import { useBreakpoint, useTheme } from '../../../src/theme';
import { useWorkout } from '../../../src/workout/WorkoutProvider';
import { Button, Card, DayChips, Icon, ListItem, PageHeader, ProgressRing, Screen, StatTile, Text, useToast } from '../../../src/ui';
import { FadeSlideIn, PopIn, Reveal, useFirstVisit } from '../../../src/motion';

const t = en.home;
/** Workout and meals sit side by side only from this width; narrower, each column is too small and words break. */
const TWO_COLUMN_MIN_WIDTH = 700;

function Today({ data }: { data: PlanData }) {
  const { colors, radius, spacing } = useTheme();
  const router = useRouter();
  // Two columns need room: below 700 px the cards would be squeezed until words break, so they stack.
  const { width } = useWindowDimensions();
  const wide = useBreakpoint() !== 'compact' && width >= TWO_COLUMN_MIN_WIDTH;
  const { active, start } = useWorkout();
  const { style } = useCoachStyle();
  const compact = useBreakpoint() === 'compact';
  const { user } = useAuth();
  const { reload } = usePlanData();
  const toast = useToast();
  const [swapping, setSwapping] = useState(false);
  const sources = useOptionSources(data.nutritionJobId);
  const first = useFirstVisit('today');
  const now = useMemo(() => new Date(), []);
  const day = dateKey(now);
  const [eaten, setEaten] = useState<number[]>([]);
  const [doneDays, setDoneDays] = useState<Weekday[]>([]);
  useEffect(() => {
    if (user) void finishedWeekdays(user.id, weekStartKey(now)).then(setDoneDays).catch(() => undefined);
  }, [user, now, active?.finishedAt]);
  useEffect(() => {
    void loadEaten(day).then(setEaten);
  }, [day]);

  const view = useMemo(
    () => buildToday({ workoutResult: data.workoutResult, nutritionResult: data.nutritionResult, preferredDays: data.preferredDays, workoutSchedule: data.workoutSchedule, date: now, exerciseNames: data.exerciseNames, exerciseBodyweight: data.exerciseBodyweight, recipes: data.recipes }),
    [data, now],
  );
  const { workout, meals } = view;
  const plannedDays = useMemo(() => {
    const w = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
    return w.success ? w.data.days.length : 0;
  }, [data]);
  const schedule = useMemo(() => scheduleFor(plannedDays, data.preferredDays, data.workoutSchedule), [plannedDays, data.preferredDays, data.workoutSchedule]);
  const chips = useMemo(() => weekChips(schedule, doneDays, now), [schedule, doneDays, now]);
  const target = meals ? data.targets?.[meals.dayType]?.kcal : undefined;
  const progress = meals ? mealProgress(meals, eaten, target) : null;
  const n = (v: number) => String(Math.round(v));

  // Where today's meals sit in the plan (the same day the card shows), to find each slot's recipe and record a swap against it.
  const slots = useMemo(() => {
    const parsed = NutritionPlanSchema.safeParse((data.nutritionResult as { plan?: unknown } | null)?.plan);
    if (!parsed.success || !meals) return [];
    const dayIndex = Math.max(0, parsed.data.days.findIndex((d) => d.dayType === meals.dayType));
    return parsed.data.days[dayIndex].meals.map((m, mealIndex) => ({ dayIndex, mealIndex, slug: m.recipeSlug, slotName: m.name, portions: m.portions }));
  }, [data, meals]);
  const source = usedStarterPlan(data.nutritionResult) ? 'template' : 'planner';
  const optionsFor = (i: number): { options: MealOption[]; all: MealOption[] } => {
    const s = slots[i];
    const cur = s ? data.recipes.find((r) => r.slug === s.slug) : undefined;
    if (!s || !cur) return { options: [], all: [] };
    const all = slotOptions(sources, user?.id, { current: { slug: s.slug, kcal: cur.kcal, portions: s.portions, proteinG: cur.protein_g }, slotName: s.slotName, profile: data.mealProfile, usedInDay: slots.map((x) => x.slug) }, { result: data.nutritionResult, dayIndex: s.dayIndex, mealIndex: s.mealIndex });
    return { options: all.slice(0, INLINE_OPTIONS), all };
  };
  const seenSlots = useMemo(() => new Set<number>(), []);
  const chooseOption = async (i: number, o: MealOption) => {
    const s = slots[i];
    if (!user || !s || swapping) return;
    setSwapping(true);
    const id = newRowId();
    const outcome = await recordMealSwapOrQueue(user.id, data.nutritionJobId, s.dayIndex, s.mealIndex, baseSlug(s.slug), o.recipe.slug, o.portions, id);
    setSwapping(false);
    if (outcome === 'failed') return toast.show(t.swapFailed, 'error');
    trackEvent('meal_swapped', { placement: 'today', slot: mealKind(s.slotName), source });
    // A new meal is not eaten yet.
    const { eaten: next, cleared } = clearEatenSlot(eaten, i);
    if (cleared) {
      setEaten(next);
      void saveEaten(day, next);
    }
    toast.show(cleared ? t.swappedNotEaten(o.recipe.name) : t.swappedTo(o.recipe.name), 'success', {
      action: {
        label: t.undoSwap,
        onPress: () => {
          // Still waiting for a connection: forget it. Otherwise delete the row that was saved.
          void cancelQueuedSwap(id).then(async (forgotten) => {
            const undone = forgotten || (await deleteMealSwap(id));
            if (undone) toast.show(t.undoneSwap, 'info');
            reload();
          });
        },
      },
    });
    if (outcome === 'saved') reload();
  };
  const toggle = (i: number) => {
    const next = toggleEaten(eaten, i);
    setEaten(next);
    void saveEaten(day, next);
  };

  return (
    <Screen variant="dashboard" onRefresh={reload}>
      <PageHeader
        title={t.title}
        subtitle={pickLine(en.coach.greeting, style, seedOf(day))}
        // Settings has no tab on a phone: it opens from here. Wider windows list it in the sidebar.
        actions={compact ? [{ icon: 'person-circle-outline', label: t.tabs.settings, onPress: () => router.push('/settings') }] : []}
      />
      <PastDueBanner />
      <PlanOutdatedCard />
      <WeeklyChangesCard />
      <WeeklyCheckinCard workoutDays={plannedDays} preferredDays={data.preferredDays} />
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text variant="heading">{t.week.title}</Text>
          <Text variant="small" tone="muted">{t.week.summary(schedule.filter((d) => doneDays.includes(d)).length, schedule.length)}</Text>
        </View>
        <DayChips chips={chips} progress={weekProgress(schedule, doneDays)} />
      </Card>
      {/* Workout and meals side by side from `medium` up, stacked on phones. */}
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: spacing.xl }}>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: spacing.xl }}>
        <Reveal first={first} index={1}>
        {workout?.kind === 'workout' ? (
          <WorkoutHero dayName={workout.dayName} meta={t.workoutMeta(workout.exercises.length, workout.minutes)}>
            {workout.exercises.map((e) => (
              <ListItem key={e.slug} title={e.name} subtitle={`${e.sets} × ${e.reps}`} onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: e.slug } })} menu={[{ label: en.common.openItem, onPress: () => router.push({ pathname: '/exercise/[slug]', params: { slug: e.slug } }) }]} />
            ))}
            <Button
              label={active && !active.finishedAt ? en.workout.resume : t.startWorkout}
              onPress={async () => {
                if (!active || active.finishedAt) {
                  await start(startInput(workout));
                }
                router.push('/workout');
              }}
            />
          </WorkoutHero>
        ) : workout?.kind === 'rest' ? (
          <Card style={{ gap: spacing.sm }}>
            <Text variant="heading">{t.restTitle}</Text>
            <Text tone="muted">{t.restBody}</Text>
            {workout.next ? <Text variant="bodyStrong">{t.nextWorkout(WEEKDAY_LABELS[workout.next.weekday], workout.next.dayName)}</Text> : null}
          </Card>
        ) : null}
        </Reveal>
        </View>

        {meals && progress ? (
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
          <Reveal first={first} index={2}>
          <Card style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="heading">{t.mealsTitle}</Text>
              <Text variant="small" tone="muted">{t.mealsProgress(progress.eatenCount, progress.total)}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
              <ProgressRing value={progress.eaten.kcal} goal={target ?? meals.totals.kcal} label={t.ring.label(Math.round(progress.eaten.kcal), Math.round(target ?? meals.totals.kcal))} size={112}>
                <Text variant="heading">{`${Math.round(progress.fraction * 100)}%`}</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: spacing.sm }}>
                <View>
                  <Text variant="caption" tone="muted">{en.plan.preview.kcal}</Text>
                  <Text variant="title">{n(progress.eaten.kcal)}</Text>
                </View>
                <View>
                  <Text variant="caption" tone="muted">{t.ring.left}</Text>
                  <Text variant="title">{n(Math.max(0, (target ?? meals.totals.kcal) - progress.eaten.kcal))}</Text>
                </View>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <StatTile compact label={en.plan.preview.protein} value={n(progress.eaten.proteinG)} unit="g" hint={data.targets ? `of ${data.targets[meals.dayType].proteinG} g` : undefined} />
              <StatTile compact label={en.plan.preview.carbs} value={n(progress.eaten.carbsG)} unit="g" hint={data.targets ? `of ${data.targets[meals.dayType].carbsG} g` : undefined} />
              <StatTile compact label={en.plan.preview.fat} value={n(progress.eaten.fatG)} unit="g" hint={data.targets ? `of ${data.targets[meals.dayType].fatG} g` : undefined} />
            </View>
            <Button label={en.food.logCta} variant="secondary" onPress={() => router.push('/food')} />
            {/* The meals sit together in one rounded group. */}
            <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, gap: spacing.sm }}>
            {meals.meals.map((m, i) => {
              const { options, all } = optionsFor(i);
              if (all.length > 0 && !seenSlots.has(i)) {
                seenSlots.add(i);
                trackEvent('meal_option_viewed', { placement: 'today', slot: mealKind(m.name), source });
              }
              return (
                <View key={`${m.name}-${i}`} style={{ gap: spacing.sm }}>
                  {/* The meal changes with a fade (instant with reduced motion) when another option is chosen. */}
                  <FadeSlideIn key={m.recipe}>
                    <ListItem
                      title={m.name}
                      subtitle={`${m.recipe} · ${m.kcal} kcal`}
                      onPress={() => toggle(i)}
                      trailing={
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                          {eaten.includes(i) ? <PopIn active><Icon name="checkmark-circle" size={20} tone="accent" /></PopIn> : null}
                          <Text variant="small" tone={eaten.includes(i) ? 'accent' : 'muted'}>{eaten.includes(i) ? t.unmarkEaten : t.markEaten}</Text>
                        </View>
                      }
                    />
                  </FadeSlideIn>
                  <MealOptions slotName={m.name} options={options} all={all} busy={swapping} onPick={(o) => void chooseOption(i, o)} />
                </View>
              );
            })}
            </View>
          </Card>
          </Reveal>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

export default function TodayScreen() {
  return (
    <FocusFade>
      <PlanGate>{(data) => <Today data={data} />}</PlanGate>
    </FocusFade>
  );
}
