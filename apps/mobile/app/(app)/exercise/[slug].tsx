import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WorkoutPlanSchema, bestSet, demoPhase, exerciseHistory, mediaKind, movementOf, muscleLabel, parseSteps, stepFigures, weekdayOf, scheduleFor, type SetRecord } from '@gymapp/shared';
import { useAuth } from '../../../src/auth/AuthProvider';
import { en } from '../../../src/copy/en';
import { type ExerciseDetail, fetchExerciseDetail, fetchExerciseSets } from '../../../src/exercise/api';
import { type PlanData, PlanDataProvider, usePlanData } from '../../../src/home/usePlanData';
import { EditSetsReps } from '../../../src/plan/EditSetsReps';
import { useCoach } from '../../../src/coach/useCoach';
import { DemoCard } from '../../../src/exercise/DemoCard';
import { MiniBody } from '../../../src/exercise/MiniBody';
import { fetchExerciseSaved, setExerciseSaved } from '../../../src/plan/api';
import { useWorkout } from '../../../src/workout/WorkoutProvider';
import { SwapSheet } from '../../../src/plan/SwapSheet';
import { useBreakpoint, useTheme, solidShadow } from '../../../src/theme';
import { Button, Card, EmptyState, Icon, InlineSkeleton, LineChart, ListItem, Mascot, Screen, ScreenSkeleton, Text, useToast } from '../../../src/ui';

const x = en.exercise;

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

/** An image, or a video on web; on phones a video opens in the system player. Nothing renders if it is missing or fails to load. */
function Media({ url, name }: { url: string | null; name: string }) {
  const { radius, colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const kind = failed ? null : mediaKind(url);
  if (!url || !kind) return null;
  if (kind === 'image') {
    return (
      <Image
        source={{ uri: url }}
        accessibilityLabel={x.media(name)}
        resizeMode="contain"
        onError={() => setFailed(true)}
        style={{ width: '100%', height: 240, borderRadius: radius.md, backgroundColor: colors.surface }}
      />
    );
  }
  if (Platform.OS === 'web') {
    return createElement('video', {
      src: url,
      controls: true,
      muted: true,
      loop: true,
      playsInline: true,
      'aria-label': x.media(name),
      onError: () => setFailed(true),
      style: { width: '100%', maxHeight: 320, borderRadius: radius.md, backgroundColor: colors.surface },
    });
  }
  return <Button label={x.watchVideo} variant="secondary" onPress={() => void Linking.openURL(url)} />;
}

function Muscles({ detail }: { detail: ExerciseDetail }) {
  const { colors, spacing } = useTheme();
  const { primary, secondary } = detail.roles;
  if (primary.length === 0 && secondary.length === 0) return <Text tone="muted">{x.noMuscles}</Text>;
  const names = (ids: readonly string[]) => ids.map(muscleLabel).join(', ');
  const rows = [...primary.map((m) => ({ m, role: x.roles.main, share: 1, color: colors.coral })), ...secondary.map((m) => ({ m, role: x.roles.helps, share: 0.55, color: colors.sun }))];
  return (
    <Card style={{ gap: spacing.md }}>
      <Text variant="heading">{x.muscles}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
        <MiniBody roles={detail.roles} />
        <View style={{ flex: 1, gap: spacing.md }}>
          {rows.map((r) => (
            <View key={r.m} accessible accessibilityLabel={`${muscleLabel(r.m)}: ${r.role}`} style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>{muscleLabel(r.m)}</Text>
                <Text variant="caption" tone="muted">{r.role}</Text>
              </View>
              <View aria-hidden style={{ height: 10, borderRadius: 5, backgroundColor: colors.track, overflow: 'hidden' }}>
                <View style={{ width: `${r.share * 100}%`, height: 10, borderRadius: 5, backgroundColor: r.color }} />
              </View>
            </View>
          ))}
        </View>
      </View>
      {primary.length ? <Text>{`${x.primary}: ${names(primary)}`}</Text> : null}
      {secondary.length ? <Text tone="muted">{`${x.secondary}: ${names(secondary)}`}</Text> : null}
    </Card>
  );
}

function History({ slug, name, state }: { slug: string; name: string; state: Load<SetRecord[]> }) {
  const { colors, radius, spacing } = useTheme();
  const h = useMemo(() => (state.status === 'ready' ? exerciseHistory(state.value, slug) : null), [state, slug]);
  const best = state.status === 'ready' ? bestSet(state.value, slug) : null;

  return (
    <Card style={{ gap: spacing.sm }}>
      <Text variant="heading">{x.history}</Text>
      {state.status === 'loading' ? <InlineSkeleton lines={4} label={en.common.loading} /> : null}
      {state.status === 'error' ? <Text tone="danger" accessibilityRole="alert">{x.historyError}</Text> : null}
      {h && h.sessions.length === 0 ? <Text tone="muted">{x.historyEmpty}</Text> : null}
      {h && h.sessions.length > 0 ? (
        <>
          {h.trend.length >= 2 ? <LineChart values={h.trend.map((p) => p.e1rm)} label={x.trendChart(name, h.trend.length)} /> : null}
          {best ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.sunTint }}>
              <Icon name="trophy" size={24} color={colors.sunDeep} />
              <Text variant="bodyStrong" style={{ flex: 1, color: colors.onSun }}>{x.bestSet(best.weightKg, best.reps, new Date(`${best.date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</Text>
            </View>
          ) : null}
          {h.bestE1rm !== null ? <Text variant="bodyStrong">{x.best(h.bestE1rm)}</Text> : null}
          {h.sessions.map((s) => (
            <ListItem key={s.date} title={s.date} subtitle={x.sessionLine(s.weightKg, s.reps)} />
          ))}
        </>
      ) : null}
    </Card>
  );
}

/** The day of the plan this exercise is in (the one it was opened from if it still has it), for "Swap exercise". */
function dayOf(data: PlanData, slug: string, hint: number): number | null {
  const parsed = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
  if (!parsed.success) return null;
  const has = (i: number) => parsed.data.days[i]?.exercises.some((e) => e.exerciseSlug === slug) ?? false;
  if (Number.isInteger(hint) && has(hint)) return hint;
  const i = parsed.data.days.findIndex((d) => d.exercises.some((e) => e.exerciseSlug === slug));
  return i >= 0 ? i : null;
}

/** The sets and reps the plan has for this exercise in that day now (after swaps and edits). */
function plannedOf(data: PlanData, slug: string, dayIndex: number): { sets: number; repsMin: number; repsMax: number } | null {
  const parsed = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
  const e = parsed.success ? parsed.data.days[dayIndex]?.exercises.find((x) => x.exerciseSlug === slug) : undefined;
  return e ? { sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax } : null;
}

function Chip({ text, tone }: { text: string; tone: 'violet' | 'sun' | 'plain' }) {
  const { colors } = useTheme();
  const look = { violet: [colors.violetTint, colors.violetText], sun: [colors.sunTint, colors.onSun], plain: [colors.card, colors.muted] }[tone];
  return (
    <View style={[{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: look[0] }, tone === 'plain' && solidShadow(colors.cardShadow, 4)]}>
      <Text style={{ fontSize: 12, lineHeight: 16, fontFamily: 'Nunito_900Black', color: look[1] }}>{text}</Text>
    </View>
  );
}

type Tab = 'how' | 'muscles' | 'history';

/** The tab strip: a white capsule whose chosen tab is filled ink with white text. */
function TabBar({ value, onChange }: { value: Tab; onChange: (v: Tab) => void }) {
  const { colors } = useTheme();
  const options: readonly { value: Tab; label: string }[] = [
    { value: 'how', label: x.tabs.how },
    { value: 'muscles', label: x.tabs.muscles },
    { value: 'history', label: x.tabs.history },
  ];
  return (
    <View accessibilityRole="tablist" accessibilityLabel={x.tabsLabel} style={[{ flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: colors.card }, solidShadow(colors.cardShadow, 4)]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(o.value)}
            style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.ink : 'transparent' }}
          >
            <Text numberOfLines={1} style={{ fontSize: 14, lineHeight: 18, fontFamily: 'Nunito_900Black', color: selected ? colors.onSpotlight : colors.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The exercise's steps: the picked one is framed in violet, and picking it moves the demo. */
function Steps({ steps, current, onPick }: { steps: readonly string[]; current: number; onPick: (i: number) => void }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {steps.map((text, i) => {
        const active = i === current;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            aria-current={active}
            onPress={() => onPick(i)}
            style={[
              { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: 2.5, borderColor: active ? colors.violet : 'transparent', marginBottom: 4 },
              active ? solidShadow(colors.violet, 4) : solidShadow(colors.cardShadow, 4),
            ]}
          >
            <View aria-hidden style={{ width: 30, height: 30, flexShrink: 0, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.violet : colors.violetTint }}>
              <Text style={{ fontSize: 15, lineHeight: 20, fontFamily: 'Nunito_900Black', color: active ? colors.onViolet : colors.violetText }}>{i + 1}</Text>
            </View>
            <Text style={{ flex: 1 }}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ExerciseBody({ slug, day }: { slug: string; day: number }) {
  const router = useRouter();
  const wide = useBreakpoint() !== 'compact';
  const { colors, radius, spacing } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  const coach = useCoach();
  const { active, start } = useWorkout();
  const { state: plan, reload } = usePlanData();
  const [state, setState] = useState<Load<ExerciseDetail | null>>({ status: 'loading' });
  const [sets, setSets] = useState<Load<SetRecord[]>>({ status: 'loading' });
  const [saved, setSaved] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [tab, setTab] = useState<Tab>('how');
  const onStep = useCallback((i: number) => setStep(i), []);

  useEffect(() => {
    let on = true;
    setState({ status: 'loading' });
    setStep(0);
    fetchExerciseDetail(slug).then(
      (value) => on && setState({ status: 'ready', value }),
      () => on && setState({ status: 'error' }),
    );
    return () => {
      on = false;
    };
  }, [slug]);
  useEffect(() => {
    if (!user) return;
    let on = true;
    setSets({ status: 'loading' });
    fetchExerciseSets(user.id, slug).then(
      (value) => on && setSets({ status: 'ready', value }),
      () => on && setSets({ status: 'error' }),
    );
    void fetchExerciseSaved(user.id, slug).then((v) => on && setSaved(v));
    return () => {
      on = false;
    };
  }, [user, slug]);

  const toggleSaved = async () => {
    if (!user) return;
    const next = !saved;
    setSaved(next);
    if (!(await setExerciseSaved(user.id, slug, next))) {
      setSaved(!next);
      return toast.show(x.saveError, 'error');
    }
    toast.show(next ? x.saved : x.unsaved, 'success');
  };

  const dayIndex = plan.status === 'ready' ? dayOf(plan.data, slug, day) : null;
  const planned = plan.status === 'ready' && dayIndex !== null ? plannedOf(plan.data, slug, dayIndex) : null;
  const inWorkout = !!active && !active.finishedAt;
  // "Start sets" opens the workout that is running, else starts the plan day this exercise is in.
  const startSets = async () => {
    if (!inWorkout) {
      if (plan.status !== 'ready' || dayIndex === null) return;
      const parsed = WorkoutPlanSchema.safeParse((plan.data.workoutResult as { plan?: unknown } | null)?.plan);
      if (!parsed.success) return;
      const d = parsed.data.days[dayIndex]!;
      await start({
        dayName: d.name,
        exercises: d.exercises.map((e) => ({ slug: e.exerciseSlug, name: plan.data.exerciseNames.get(e.exerciseSlug) ?? e.exerciseSlug, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds, bodyweight: plan.data.exerciseBodyweight.get(e.exerciseSlug) ?? false })),
      });
    }
    router.navigate('/workout');
  };

  const isToday = (() => {
    if (plan.status !== 'ready' || dayIndex === null) return false;
    const parsed = WorkoutPlanSchema.safeParse((plan.data.workoutResult as { plan?: unknown } | null)?.plan);
    if (!parsed.success) return false;
    return scheduleFor(parsed.data.days.length, plan.data.preferredDays, plan.data.workoutSchedule)[dayIndex] === weekdayOf(new Date());
  })();

  const body = () => {
    if (state.status === 'loading') return <ScreenSkeleton title={false} label={en.common.loading} />;
    if (state.status === 'error') return <EmptyState kind="error" title={x.loadError} actionLabel={en.common.retry} onAction={() => router.replace({ pathname: '/exercise/[slug]', params: { slug } })} />;
    if (!state.value) return <EmptyState kind="missing" title={x.missing} />;
    const ex = state.value;
    const steps = parseSteps(ex.instructions);
    const figures = steps.length > 0 ? stepFigures(slug, steps.length) : null;
    const lastKg = sets.status === 'ready' ? (exerciseHistory(sets.value, slug).sessions[0]?.weightKg ?? 0) : 0;
    const line = planned ? x.setsReps(planned.sets, planned.repsMin, planned.repsMax) : null;
    const current = Math.min(step, Math.max(0, steps.length - 1));
    const avoid = x.avoid[movementOf(slug) ?? 'other'] ?? x.avoid.other!;
    const colStyle = { flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: spacing.lg } as const;
    return (
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Text variant="display" accessibilityRole="header" aria-level={1} numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, fontSize: 26, lineHeight: 30, fontFamily: 'Nunito_900Black' }}>{ex.name}</Text>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: saved }} aria-checked={saved} accessibilityLabel={x.save} onPress={() => void toggleSaved()} style={[{ width: 44, height: 44, flexShrink: 0, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }, solidShadow(colors.cardShadow, 4)]}>
            <Icon name={saved ? 'heart' : 'heart-outline'} size={22} color={saved ? colors.coralDeep : colors.ink} />
          </Pressable>
        </View>
        <View testID="exercise-chips" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {line ? <Chip tone="violet" text={isToday ? x.today(line) : line} /> : null}
          {lastKg > 0 ? <Chip tone="sun" text={`${lastKg} kg`} /> : null}
          {ex.equipment ? <Chip tone="plain" text={x.equipment(ex.equipment.replace(/_/g, ' '))} /> : null}
        </View>
        <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: spacing.xl }}>
          <View style={colStyle}>
            <Media url={ex.mediaUrl} name={ex.name} />
            {figures ? <DemoCard name={ex.name} steps={steps} figures={figures} step={current} onStep={onStep} /> : null}
            {!figures && steps.length > 0 ? <Text testID="step-figures-placeholder" variant="caption" tone="muted">{x.noPictures}</Text> : null}
          </View>
          <View style={colStyle}>
            <TabBar value={tab} onChange={setTab} />
            {tab === 'how' ? (
              <View style={{ gap: spacing.sm }}>
                {steps.length === 0 ? <Text tone="muted">{x.noSteps}</Text> : null}
                <Steps steps={steps} current={current} onPick={setStep} />
                {steps.length > 0 ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 }}>
                    <Mascot kind={coach.kind} mood="think" size={60} decorative />
                    <View style={{ flex: 1, paddingVertical: 9, paddingHorizontal: 12, borderRadius: radius.lg, borderBottomLeftRadius: 6, backgroundColor: colors.violetTint }}>
                      <Text variant="bodyStrong" style={{ color: colors.violetText, fontSize: 13, lineHeight: 18 }}>{x.tips[demoPhase(current, steps.length)]}</Text>
                    </View>
                  </View>
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {avoid.map((a) => (
                    <View key={a} accessible accessibilityLabel={`${x.avoidTitle}: ${a}`} style={{ flexGrow: 1, flexBasis: '45%', height: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: 10, borderRadius: 16, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.missed.border }}>
                      <Icon name="close-circle" size={22} color={colors.coralDeep} />
                      <Text variant="small" style={{ flex: 1, fontSize: 12, lineHeight: 15 }}>{a}</Text>
                    </View>
                  ))}
                </View>
                {plan.status === 'ready' && dayIndex !== null && planned ? <EditSetsReps slug={slug} dayIndex={dayIndex} current={planned} data={plan.data} onChanged={reload} /> : null}
              </View>
            ) : null}
            {tab === 'muscles' ? <Muscles detail={ex} /> : null}
            {tab === 'history' ? <History slug={slug} name={ex.name} state={sets} /> : null}
          </View>
        </View>
        {plan.status === 'ready' && dayIndex !== null ? (
          <SwapSheet
            target={swapOpen ? { dayIndex, slug, name: ex.name } : null}
            data={plan.data}
            onClose={() => setSwapOpen(false)}
            onSwapped={() => {
              setSwapOpen(false);
              reload();
              router.back();
            }}
          />
        ) : null}
      </>
    );
  };

  const canStart = state.status === 'ready' && !!state.value && (dayIndex !== null || inWorkout);
  return (
    <Screen
      variant="dashboard"
      style={{ gap: spacing.md }}
      footer={
        canStart ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {dayIndex !== null ? (
              <Button
                label={x.swapShort}
                variant="secondary"
                onPress={() => setSwapOpen(true)}
                style={[{ minHeight: 60, borderRadius: 20, paddingHorizontal: 20 }, solidShadow(colors.violetShadow, 5)]}
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <Button label={x.startSets} onPress={() => void startSets()} style={{ minHeight: 60, borderRadius: 20 }} />
            </View>
          </View>
        ) : undefined
      }
    >
      {body()}
    </Screen>
  );
}

export default function ExerciseScreen() {
  const { slug, day } = useLocalSearchParams<{ slug: string; day?: string }>();
  return (
    <PlanDataProvider>
      <ExerciseBody slug={String(slug)} day={Number(day)} />
    </PlanDataProvider>
  );
}
