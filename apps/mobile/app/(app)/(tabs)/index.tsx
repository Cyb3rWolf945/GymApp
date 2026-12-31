import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { INLINE_OPTIONS, type MealOption, baseSlug, repairNutritionPlan, WEEKDAY_LABELS, WorkoutPlanSchema, buildToday, scheduleFor, weekStartKey, type WeekPlan, parseWeekPlan, effectiveSchedule, weekStrip, weekDates, latestMissed, moveTarget, streakDays, weekdayOf, clearEatenSlot, dateKey, mealKind, mealProgress, pickLine, seedOf, toggleEaten, usedStarterPlan } from '@gymapp/shared';
import { trackEvent } from '../../../src/analytics/track';
import { useAuth } from '../../../src/auth/AuthProvider';
import { useCoach } from '../../../src/coach/useCoach';
import { PastDueBanner } from '../../../src/billing/PastDueBanner';
import { WeeklyCheckinCard } from '../../../src/checkin/WeeklyCheckinCard';
import { WeeklyChangesCard } from '../../../src/plan/WeeklyChangesCard';
import { PlanOutdatedCard } from '../../../src/profile/PlanOutdatedCard';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { loadEaten, saveEaten } from '../../../src/home/eaten';
import { MealOptions } from '../../../src/home/MealOptions';
import { newRowId, slotOptions, useOptionSources } from '../../../src/home/useMealOptions';
import { deleteMealSwap, recordMealSwapOrQueue, saveWeekPlan } from '../../../src/plan/api';
import { MissedCard } from '../../../src/home/MissedCard';
import { shortDayName } from '../../../src/home/dayName';
import { TodayHeader } from '../../../src/home/TodayHeader';
import { FEATURES } from '../../../src/config/features';
import { type TodayRing, TodayRings } from '../../../src/home/TodayRings';
import { fetchWaterToday } from '../../../src/quicklog/api';
import { hasUnreadNotifications } from '../../../src/notifications/api';
import { WATER_GOAL_ML, litres } from '../../../src/quicklog/logic';
import { fetchFinishedSessions } from '../../../src/progress/api';
import { cancelQueuedSwap } from '../../../src/plan/mealSwapQueue';
import { WorkoutHero } from '../../../src/home/WorkoutHero';
import { PlanGate } from '../../../src/home/PlanGate';
import { type PlanData, usePlanData } from '../../../src/home/usePlanData';
import { startInput } from '../../../src/nav/todayWorkout';
import { fonts, solidShadow, useBreakpoint, useTheme } from '../../../src/theme';
import { useWorkout } from '../../../src/workout/WorkoutProvider';
import { Button, Card, FoodArt, Icon, ListItem, Mascot, Screen, Text, useToast } from '../../../src/ui';
import { FadeSlideIn, PopIn, Reveal, useFirstVisit } from '../../../src/motion';

const t = en.home;
/** Workout and meals sit side by side only from this width; narrower, each column is too small and words break. */
const TWO_COLUMN_MIN_WIDTH = 700;

function Today({ data }: { data: PlanData }) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  // Two columns need room: below 700 px the cards would be squeezed until words break, so they stack.
  const { width } = useWindowDimensions();
  const wide = useBreakpoint() !== 'compact' && width >= TWO_COLUMN_MIN_WIDTH;
  const { active, start } = useWorkout();
  const { style, kind: coachKind } = useCoach();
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
  const [sessions, setSessions] = useState<string[]>([]);
  const [waterMl, setWaterMl] = useState<number | null>(null);
  const [hasUnread, setHasUnread] = useState(false);
  const [showExercises, setShowExercises] = useState(false);
  const weekStart = weekStartKey(now);
  const [weekPlan, setWeekPlan] = useState<WeekPlan>(() => parseWeekPlan(data.weekPlan, weekStart));
  useEffect(() => setWeekPlan(parseWeekPlan(data.weekPlan, weekStart)), [data.weekPlan, weekStart]);
  useEffect(() => {
    if (user) void fetchFinishedSessions(user.id).then((r) => setSessions(r.flatMap((x) => (x.finishedAt ? [x.finishedAt] : [])))).catch(() => undefined);
  }, [user, active?.finishedAt]);
  // Water can be logged elsewhere (Quick log), so it is read again every time Today is looked at.
  useFocusEffect(
    useCallback(() => {
      void fetchWaterToday().then(setWaterMl).catch(() => undefined);
      if (user) void hasUnreadNotifications().then(setHasUnread).catch(() => undefined);
      else setHasUnread(false);
    }, [user]),
  );
  useEffect(() => {
    void loadEaten(day).then(setEaten);
  }, [day]);

  const plannedDays = useMemo(() => {
    const w = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
    return w.success ? w.data.days.length : 0;
  }, [data]);
  const dayNames = useMemo(() => {
    const w = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
    return w.success ? w.data.days.map((d) => d.name) : [];
  }, [data]);
  const schedule = useMemo(() => scheduleFor(plannedDays, data.preferredDays, data.workoutSchedule), [plannedDays, data.preferredDays, data.workoutSchedule]);
  const week = useMemo(() => effectiveSchedule(schedule, weekPlan), [schedule, weekPlan]);
  const view = useMemo(
    () => buildToday({ workoutResult: data.workoutResult, nutritionResult: data.nutritionResult, preferredDays: data.preferredDays, workoutSchedule: data.workoutSchedule, weekSchedule: week, date: now, exerciseNames: data.exerciseNames, exerciseBodyweight: data.exerciseBodyweight, recipes: data.recipes }),
    [data, week, now],
  );
  const { workout, meals } = view;
  const dates = useMemo(() => weekDates(now), [now]);
  const doneDays = useMemo(() => [...new Set(sessions.map((f) => new Date(f)).filter((d) => d >= dates[0]).map(weekdayOf))], [sessions, dates]);
  const chips = useMemo(() => weekStrip(schedule, weekPlan, doneDays, now, data.memberSince), [schedule, weekPlan, doneDays, now, data.memberSince]);
  const scheduleOn = useCallback((d: Date) => (d >= dates[0] ? week : schedule), [dates, week, schedule]);
  const streak = useMemo(() => streakDays(sessions, scheduleOn, now), [sessions, scheduleOn, now]);
  const dayLabels = Object.fromEntries(week.map((d, i) => [d, shortDayName(dayNames[i] ?? '')]));
  const missed = latestMissed(chips);
  const missedIndex = missed ? week.indexOf(missed) : -1;
  const moveDay = moveTarget(week, doneDays, now);
  const missedDate = missed ? dates[chips.findIndex((c) => c.day === missed)] : null;
  const endedStreak = useMemo(
    () => (missedDate ? streakDays(sessions, scheduleOn, new Date(missedDate.getFullYear(), missedDate.getMonth(), missedDate.getDate() - 1, 12)) : 0),
    [missedDate, sessions, scheduleOn],
  );
  const dayWord = (d: (typeof chips)[number]['day']) => (d === weekdayOf(now) ? en.home.missed.today : WEEKDAY_LABELS[d]);
  const planned = chips.filter((c) => c.state !== 'rest').length;

  const changeWeek = async (next: WeekPlan, title: string, detail: string, tone: 'coach' | 'missed') => {
    if (!user) return;
    const before = weekPlan;
    // A save that fails puts back what was on screen before it, and says so; only a saved change is announced.
    const save = async (plan: WeekPlan, previous: WeekPlan): Promise<boolean> => {
      setWeekPlan(plan);
      if (await saveWeekPlan(user.id, plan)) {
        reload();
        return true;
      }
      setWeekPlan(previous);
      toast.show(en.home.missed.saveError, 'error');
      return false;
    };
    if (await save(next, before)) toast.show(title, tone, { detail, action: { label: en.home.missed.undo, onPress: () => void save(before, next) } });
  };
  const moveMissed = () => {
    if (!missed || !moveDay) return;
    const name = shortDayName(dayNames[missedIndex] ?? '');
    // The key is the day in the weekly schedule, also when the workout was already moved once.
    const from = schedule[missedIndex];
    void changeWeek({ ...weekPlan, moved: { ...weekPlan.moved, [from]: moveDay } }, en.home.missed.moved(name, dayWord(moveDay)), en.home.missed.movedDetail, 'coach');
  };
  const skipMissed = () => {
    if (!missed) return;
    const name = shortDayName(dayNames[missedIndex] ?? '');
    void changeWeek({ ...weekPlan, skipped: [...weekPlan.skipped, missed] }, en.home.missed.skipped(name), en.home.missed.skippedDetail(planned - 1, schedule.length), 'missed');
  };
  const target = meals ? data.targets?.[meals.dayType]?.kcal : undefined;
  const progress = meals ? mealProgress(meals, eaten, target) : null;
  const nf = (v: number) => Math.round(v).toLocaleString('en-US');
  const slotTints: Record<string, string> = { breakfast: colors.sunTint, snack: colors.coralTint, lunch: colors.skyTint, dinner: colors.violetTint, other: colors.tealTint };
  const rings: TodayRing[] = [
    ...(meals && progress
      ? [
          { key: 'kcal', label: t.rings.kcal, text: nf(progress.eaten.kcal), description: t.rings.kcalLabel(Math.round(progress.eaten.kcal), Math.round(target ?? meals.totals.kcal)), value: progress.eaten.kcal, goal: target ?? meals.totals.kcal, color: colors.coral, icon: 'flame' as const, onPress: () => router.push('/nutrition') },
          { key: 'protein', label: t.rings.protein, text: t.rings.grams(Math.round(progress.eaten.proteinG)), description: t.rings.proteinLabel(Math.round(progress.eaten.proteinG), Math.round(data.targets?.[meals.dayType]?.proteinG ?? meals.totals.proteinG)), value: progress.eaten.proteinG, goal: data.targets?.[meals.dayType]?.proteinG ?? meals.totals.proteinG, color: colors.violet, icon: 'barbell' as const, onPress: () => router.push('/nutrition') },
        ]
      : []),
    { key: 'water', label: t.rings.water, text: t.rings.litresValue(litres(waterMl ?? 0)), description: t.rings.waterLabel(litres(waterMl ?? 0), litres(WATER_GOAL_ML)), value: waterMl ?? 0, goal: WATER_GOAL_ML, color: colors.sky, icon: 'water' as const, onPress: () => router.push('/quick-log') },
  ];

  // Where today's meals sit in the plan (the same day the card shows), to find each slot's recipe and record a swap against it.
  const slots = useMemo(() => {
    const parsed = repairNutritionPlan((data.nutritionResult as { plan?: unknown } | null)?.plan);
    if (!parsed || !meals) return [];
    const dayIndex = Math.max(0, parsed.days.findIndex((d) => d.dayType === meals.dayType));
    return parsed.days[dayIndex].meals.map((m, mealIndex) => ({ dayIndex, mealIndex, slug: m.recipeSlug, slotName: m.name, portions: m.portions }));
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
  const resuming = Boolean(active && !active.finishedAt);
  const toggle = (i: number) => {
    const next = toggleEaten(eaten, i);
    setEaten(next);
    void saveEaten(day, next);
  };

  return (
    <Screen variant="dashboard" onRefresh={reload} topColor={compact ? colors.head : undefined}>
      <TodayHeader
        name={data.displayName}
        now={now}
        streak={streak}
        chips={chips}
        dates={dates}
        dayLabels={dayLabels}
        onProfile={() => router.push('/profile')}
        // The coach chat (T28): an Elite screen. The chat screen sends non-Elite users to the plans page.
        onChat={FEATURES.chat ? () => router.push('/chat') : undefined}
        onNotifications={() => router.push('/notifications')}
        hasUnread={hasUnread}
      />
      <PastDueBanner />
      <PlanOutdatedCard />
      <WeeklyChangesCard />
      {/* Workout and meals side by side from `medium` up, stacked on phones. */}
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: spacing.xl }}>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: spacing.md }}>
        {missed && missedIndex >= 0 ? (
          <MissedCard
            kind={coachKind}
            dayName={shortDayName(dayNames[missedIndex] ?? '')}
            weekday={WEEKDAY_LABELS[missed]}
            moveTo={moveDay ? dayWord(moveDay) : null}
            endedStreak={streak === 0 ? endedStreak : 0}
            chips={chips}
            onMove={moveMissed}
            onSkip={skipMissed}
          />
        ) : null}
        <Reveal first={first} index={1}>
        {workout?.kind === 'workout' ? (
          <WorkoutHero dayName={workout.dayName} meta={t.workoutMeta(workout.exercises.length, workout.minutes)} pill={t.todayPill(week.indexOf(weekdayOf(now)) + 1, week.length)}>
            <Text variant="bodyStrong" tone="muted">{pickLine(en.coach.greeting, style, seedOf(day))}</Text>
            <Button
              label={resuming ? en.workout.resume : t.startWorkout}
              icon={resuming ? undefined : <Icon name="play" size={20} color={colors.onAccent} />}
              style={{ minHeight: 56, borderRadius: 18 }}
              onPress={async () => {
                if (!resuming) {
                  await start(startInput(workout));
                }
                router.push('/workout');
              }}
            />
            <Button label={showExercises ? t.hideExercises : t.showExercises} variant="ghost" onPress={() => setShowExercises((v) => !v)} />
            {showExercises
              ? workout.exercises.map((e) => (
                  <ListItem key={e.slug} title={e.name} subtitle={`${e.sets} × ${e.reps}`} onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: e.slug } })} menu={[{ label: en.common.openItem, onPress: () => router.push({ pathname: '/exercise/[slug]', params: { slug: e.slug } }) }]} />
                ))
              : null}
          </WorkoutHero>
        ) : workout?.kind === 'rest' ? (
          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Mascot kind={coachKind} mood="sleep" size={64} decorative />
              <View style={{ flex: 1 }}>
                <Text variant="heading">{t.restTitle}</Text>
                <Text tone="muted">{t.restBody}</Text>
              </View>
            </View>
            <Text variant="small" tone="muted">{pickLine(en.coach.greeting, style, seedOf(day))}</Text>
            {workout.next ? <Text variant="bodyStrong">{t.nextWorkout(WEEKDAY_LABELS[workout.next.weekday], workout.next.dayName)}</Text> : null}
          </Card>
        ) : null}
        </Reveal>
        <TodayRings rings={rings} />
        {/* The community strip sits right under the rings, above the check-in, so the win is above the fold like the mockup. */}
        <Pressable
          onPress={() => router.push('/community')}
          accessibilityRole="button"
          accessibilityLabel={`${en.home.communityStrip.title}. ${en.home.communityStrip.body}`}
          style={[
            { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20, backgroundColor: colors.teal },
            solidShadow(colors.tealDeep, 4),
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }} aria-hidden>
            {(['M', 'L', 'J'] as const).map((initial, i) => (
              <View
                key={initial}
                style={{
                  width: 28,
                  height: 28,
                  marginLeft: i === 0 ? 0 : -9,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  // The middle circle is `violetDeep` (not `ink`, which turns light in dark mode) so white stays ≥4.5:1 in both themes.
                  backgroundColor: [colors.coralStrong, colors.violetDeep, colors.skyStrong][i],
                  borderWidth: 2,
                  borderColor: colors.teal,
                }}
              >
                {/* White reads on coral, ink and sky in both themes (onAccent2 is dark in dark mode). */}
                <Text variant="caption" style={{ color: colors.onViolet }}>{initial}</Text>
              </View>
            ))}
          </View>
          <Text variant="bodyStrong" style={{ flex: 1, color: colors.onTeal }}>{en.home.communityStrip.body}</Text>
          <Icon name="chevron-forward" size={18} color={colors.onTeal} />
        </Pressable>
        <WeeklyCheckinCard workoutDays={plannedDays} preferredDays={data.preferredDays} />
        </View>

        {meals && progress ? (
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
          <Reveal first={first} index={2}>
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="heading">{t.mealsTitle}</Text>
              <Text variant="small" tone="muted">{t.mealsProgress(progress.eatenCount, progress.total)}</Text>
            </View>
            {data.targets ? (
              <Text variant="small" tone="muted">{t.mealsSummary(Math.round(Math.max(0, (target ?? meals.totals.kcal) - progress.eaten.kcal)), Math.round(progress.eaten.carbsG), Math.round(progress.eaten.fatG))}</Text>
            ) : null}
            <View style={{ gap: 10 }}>
            {meals.meals.map((m, i) => {
              const { options, all } = optionsFor(i);
              const kind = mealKind(m.name);
              const isEaten = eaten.includes(i);
              if (all.length > 0 && !seenSlots.has(i)) {
                seenSlots.add(i);
                trackEvent('meal_option_viewed', { placement: 'today', slot: kind, source });
              }
              return (
                <View key={`${m.name}-${i}`} style={{ gap: spacing.sm }}>
                  {/* The meal changes with a fade (instant with reduced motion) when another option is chosen. */}
                  <FadeSlideIn key={m.recipe}>
                    <View testID={`today-meal-${kind}`} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 22, padding: 10 }, solidShadow(colors.cardShadow, 5)]}>
                      <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: slotTints[kind] ?? colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <FoodArt kind={kind} name={m.recipe} size={46} />
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${m.name}: ${m.recipe}`}
                        onPress={() => router.push({ pathname: '/recipe/[slug]', params: { slug: baseSlug(slots[i]?.slug ?? m.recipe), portions: String(slots[i]?.portions ?? 1), meal: m.name } })}
                        style={{ flex: 1, minWidth: 0, gap: 2 }}
                      >
                        <Text style={{ fontSize: 12, fontFamily: fonts.label, color: colors.muted }}>{m.name}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.title, color: isEaten ? colors.muted : colors.ink, textDecorationLine: isEaten ? 'line-through' : 'none' }}>{m.recipe}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 12, fontFamily: fonts.body, color: colors.muted }}>
                          {`${m.kcal}\u00A0kcal · ${Math.round(m.proteinG)}\u00A0g\u00A0protein`}
                        </Text>
                      </Pressable>
                      <View style={{ alignItems: 'center', gap: 2 }}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${m.name} · ${isEaten ? t.unmarkEaten : t.markEaten}`}
                          onPress={() => toggle(i)}
                          style={[{
                            width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                            backgroundColor: isEaten ? colors.lime : colors.card,
                            borderWidth: isEaten ? 0 : 2.5,
                            borderColor: colors.border,
                          }, solidShadow(isEaten ? colors.limeShadow : colors.cardShadow, 4)]}
                        >
                          {isEaten ? <PopIn active><Icon name="checkmark" size={22} color={colors.onAccent} /></PopIn> : <Icon name="checkmark" size={22} color={colors.muted} />}
                        </Pressable>
                        {isEaten ? <Text variant="caption" style={{ color: colors.muted }}>{t.unmarkEaten}</Text> : null}
                      </View>
                    </View>
                  </FadeSlideIn>
                  <MealOptions slotName={m.name} options={options} all={all} busy={swapping} onPick={(o) => void chooseOption(i, o)} />
                </View>
              );
            })}
            </View>
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={en.food.logCta} variant="secondary" onPress={() => router.push('/food')} />
            </View>
          </View>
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
