import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  WEEKDAYS,
  WEEKDAY_LABELS,
  WorkoutPlanSchema,
  effectiveSchedule,
  estimateSessionMinutes,
  moveTarget,
  parseWeekPlan,
  scheduleFor,
  weekDates,
  weekStartKey,
  weekStrip,
  weekdayOf,
  type Weekday,
  type WeekPlan,
} from '@gymapp/shared';
import { useAuth } from '../../../src/auth/AuthProvider';
import { CoachNote } from '../../../src/coach/CoachNote';
import { en } from '../../../src/copy/en';
import { FocusFade, Reveal, useFirstVisit } from '../../../src/motion';
import { useToast } from '../../../src/ui/Toast';
import { PlanGate } from '../../../src/home/PlanGate';
import { saveWeekPlan } from '../../../src/plan/api';
import { ScheduleSheet } from '../../../src/plan/ScheduleSheet';
import { PlanOutdatedCard } from '../../../src/profile/PlanOutdatedCard';
import { usePlanData, type PlanData } from '../../../src/home/usePlanData';
import { fetchFinishedSessions } from '../../../src/progress/api';
import { fonts, solidShadow, useTheme } from '../../../src/theme';
import { Icon, PageHeader, Screen, Text } from '../../../src/ui';
import { useWorkout } from '../../../src/workout/WorkoutProvider';

const t = en.home;
const p = t.planWeek;

interface Row {
  weekday: Weekday;
  date: Date;
  kind: 'done' | 'missed' | 'today' | 'plan' | 'rest' | 'moved';
  title: string;
  sub: string;
  planIndex?: number;
  sessionId?: string;
}

interface FinishedSession {
  id: string;
  startedAt: string;
  finishedAt: string | null;
}

/** A week of workouts: seven day rows, the week's progress and the actions that belong to each state. */
function Plan({ data }: { data: PlanData }) {
  const { colors, spacing } = useTheme();
  const first = useFirstVisit('plan');
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const { active, start } = useWorkout();
  const { reload } = usePlanData();
  const [editing, setEditing] = useState(false);
  const [sessions, setSessions] = useState<FinishedSession[]>([]);
  const parsed = useMemo(() => WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan), [data]);
  const plan = parsed.success ? parsed.data : null;
  const schedule = useMemo(() => (plan ? scheduleFor(plan.days.length, data.preferredDays, data.workoutSchedule) : []), [data.preferredDays, data.workoutSchedule, plan]);
  const now = useMemo(() => new Date(), []);
  const weekStart = weekStartKey(now);
  const [weekPlan, setWeekPlan] = useState<WeekPlan>(() => parseWeekPlan(data.weekPlan, weekStart));
  useEffect(() => setWeekPlan(parseWeekPlan(data.weekPlan, weekStart)), [data.weekPlan, weekStart]);

  useFocusEffect(
    useCallback(() => {
      if (user) void fetchFinishedSessions(user.id).then(setSessions).catch(() => undefined);
    }, [user, active?.finishedAt]),
  );

  const week = useMemo(() => effectiveSchedule(schedule, weekPlan), [schedule, weekPlan]);
  const dates = useMemo(() => weekDates(now), [now]);
  const doneByDay = useMemo(() => {
    const map = new Map<Weekday, FinishedSession>();
    const from = dates[0]?.getTime() ?? 0;
    const to = new Date(dates[6]?.getFullYear() ?? 0, (dates[6]?.getMonth() ?? 0), (dates[6]?.getDate() ?? 0) + 1).getTime();
    for (const s of sessions) {
      if (!s.finishedAt) continue;
      const at = Date.parse(s.finishedAt);
      if (at < from || at >= to) continue;
      const day = weekdayOf(new Date(s.finishedAt));
      const before = map.get(day);
      if (!before || (before.finishedAt && at > Date.parse(before.finishedAt))) map.set(day, s);
    }
    return map;
  }, [dates, sessions]);
  const doneDays = useMemo(() => [...doneByDay.keys()], [doneByDay]);
  const chips = useMemo(() => weekStrip(schedule, weekPlan, doneDays, now, data.memberSince), [schedule, weekPlan, doneDays, now, data.memberSince]);
  const todayIndex = WEEKDAYS.indexOf(weekdayOf(now));
  const moveDay = useMemo(() => moveTarget(week, doneDays, now), [week, doneDays, now]);
  const doneCount = chips.filter((c) => c.state === 'done').length;
  const missedCount = chips.filter((c) => c.state === 'missed').length;
  const total = plan?.days.length ?? 0;
  const minutesOf = (s: FinishedSession) => Math.max(1, Math.round((Date.parse(s.finishedAt ?? '') - Date.parse(s.startedAt)) / 60000));

  const rows = useMemo<Row[]>(() => {
    if (!plan) return [];
    return WEEKDAYS.map((weekday, i) => {
      const date = dates[i]!;
      const done = doneByDay.get(weekday);
      const planIndex = week.indexOf(weekday);
      const originalIndex = schedule.indexOf(weekday);
      const movedTo = weekPlan.moved[weekday];
      const movedFrom = (Object.entries(weekPlan.moved) as [Weekday, Weekday][]).find(([, to]) => to === weekday)?.[0];
      const skipped = weekPlan.skipped.includes(weekday) && !movedTo;
      const day = planIndex >= 0 ? plan.days[planIndex] : undefined;
      const original = originalIndex >= 0 ? plan.days[originalIndex] : undefined;
      const shownDay = day ?? original;
      const name = shownDay?.name ?? p.workout;
      const exercises = shownDay?.exercises.length ?? 0;
      const minutes = shownDay ? estimateSessionMinutes(shownDay) : 0;
      if (done) {
        return { weekday, date, kind: 'done', title: name, sub: p.done(minutesOf(done)), planIndex: planIndex >= 0 ? planIndex : undefined, sessionId: done.id };
      }
      if (movedTo) {
        return { weekday, date, kind: 'moved', title: name, sub: p.movedTo(WEEKDAY_LABELS[movedTo]) };
      }
      if (skipped) {
        return { weekday, date, kind: 'rest', title: p.rest, sub: p.skipped };
      }
      if (planIndex >= 0 && day) {
        if (i === todayIndex) {
          return { weekday, date, kind: 'today', title: name, sub: movedFrom ? p.movedFrom(WEEKDAY_LABELS[movedFrom]) : p.today(exercises, minutes), planIndex };
        }
        if (i < todayIndex) {
          return { weekday, date, kind: 'missed', title: name, sub: p.missed, planIndex };
        }
        return { weekday, date, kind: 'plan', title: name, sub: movedFrom ? p.movedFrom(WEEKDAY_LABELS[movedFrom]) : p.planned(exercises, minutes), planIndex };
      }
      const restKey = weekday === 'thu' || weekday === 'sat' || weekday === 'sun' ? weekday : 'other';
      return { weekday, date, kind: 'rest', title: p.rest, sub: p.restSub[restKey] };
    });
  }, [dates, doneByDay, p, plan, schedule, todayIndex, week, weekPlan.moved, weekPlan.skipped]);

  const saveWeek = async (next: WeekPlan, previous: WeekPlan): Promise<boolean> => {
    if (!user) return false;
    setWeekPlan(next);
    if (await saveWeekPlan(user.id, next)) {
      reload();
      return true;
    }
    setWeekPlan(previous);
    toast.show(t.missed.saveError, 'error');
    return false;
  };

  const moveMissed = async (row: Row) => {
    if (!moveDay) return;
    const before = weekPlan;
    const name = row.title;
    const day = WEEKDAY_LABELS[moveDay];
    if (await saveWeek({ ...weekPlan, moved: { ...weekPlan.moved, [row.weekday]: moveDay } }, before)) {
      toast.show(t.missed.moved(name, day), 'coach', {
        detail: t.missed.movedDetail,
        action: { label: t.missed.undo, onPress: () => void saveWeek(before, weekPlan) },
      });
    }
  };

  const startDay = async (index: number) => {
    if (!plan) return;
    if (!active || active.finishedAt) {
      const day = plan.days[index]!;
      await start({
        dayName: day.name,
        exercises: day.exercises.map((e) => ({
          slug: e.exerciseSlug,
          name: data.exerciseNames.get(e.exerciseSlug) ?? e.exerciseSlug,
          sets: e.sets,
          repsMin: e.repsMin,
          repsMax: e.repsMax,
          restSeconds: e.restSeconds,
          bodyweight: data.exerciseBodyweight.get(e.exerciseSlug) ?? false,
        })),
      });
    }
    router.push('/workout');
  };

  const previewDay = (index: number) => {
    const exercise = plan?.days[index]?.exercises[0];
    if (exercise) router.push({ pathname: '/exercise/[slug]', params: { slug: exercise.exerciseSlug, day: String(index) } });
  };

  return (
    <Screen variant="reading" onRefresh={reload} style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PageHeader title={t.planTitle} />
        </View>
        {plan ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.schedule.action}
            onPress={() => setEditing(true)}
            style={[{ height: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }, solidShadow(colors.cardShadow, 4)]}
          >
            <Text style={{ fontSize: 14, fontFamily: fonts.title, color: colors.violetText }}>{t.schedule.action}</Text>
          </Pressable>
        ) : null}
      </View>
      {plan ? <CoachNote testID="why-this-plan" label={en.plan.preview.why} text={plan.rationale} /> : null}
      <PlanOutdatedCard />
      {plan ? <ScheduleSheet visible={editing} onClose={() => setEditing(false)} data={data} dayNames={plan.days.map((d) => d.name)} onChanged={reload} /> : null}

      {plan ? (
        <View testID="week-progress" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
            {plan.days.map((_, i) => {
              const weekday = week[i];
              const at = WEEKDAYS.indexOf(weekday);
              const state = doneByDay.has(weekday) ? 'done' : at < todayIndex ? 'missed' : 'track';
              if (state === 'done') return <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.lime }} />;
              if (state === 'missed') {
                return (
                  <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.missed.tile, flexDirection: 'row', justifyContent: 'space-around' }}>
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <View key={n} style={{ width: 5, height: 16, marginTop: -3, backgroundColor: colors.missed.stripe, transform: [{ rotate: '24deg' }] }} />
                    ))}
                  </View>
                );
              }
              return <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.track }} />;
            })}
          </View>
          <Text style={{ fontSize: 13, fontFamily: fonts.title, color: colors.muted }}>{p.summary(doneCount, missedCount, total)}</Text>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        {rows.map((row, i) => {
          const rowStyle =
            row.kind === 'done' ? { backgroundColor: colors.limeTint }
              : row.kind === 'missed' ? { backgroundColor: colors.card, borderWidth: 2.5, borderStyle: 'dashed' as const, borderColor: colors.missed.stripe }
                : row.kind === 'moved' ? { backgroundColor: colors.violetTint, opacity: 0.7 }
                  : row.kind === 'today' ? { backgroundColor: colors.card, borderWidth: 2.5, borderColor: colors.violet, ...solidShadow(colors.violetShadow, 5) }
                    : row.kind === 'plan' ? { backgroundColor: colors.card, ...solidShadow(colors.cardShadow, 4) }
                      : { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.divider };
          const badge = row.kind === 'done' ? { bg: colors.lime, fg: colors.onAccent }
            : row.kind === 'missed' ? { bg: colors.missed.tile, fg: colors.missed.title }
              : row.kind === 'today' ? { bg: colors.violet, fg: colors.onViolet }
                : row.kind === 'plan' ? { bg: colors.violetTint, fg: colors.violetText }
                  : { bg: colors.surfaceAlt, fg: colors.muted };
          const titleColor = row.kind === 'missed' ? colors.missed.title : row.kind === 'rest' || row.kind === 'moved' ? colors.muted : colors.ink;
          const subColor = row.kind === 'missed' ? colors.missed.title : colors.muted;
          return (
            <Reveal key={row.weekday} first={first} index={i}>
              <View testID={`plan-row-${row.weekday}`} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 10, minHeight: 64 }, rowStyle]}>
                <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: badge.bg }}>
                  <Text style={{ fontSize: 11, fontFamily: fonts.title, color: badge.fg }}>{WEEKDAY_LABELS[row.weekday].slice(0, 3).toUpperCase()}</Text>
                  <Text style={{ fontSize: 17, lineHeight: 17, fontFamily: fonts.title, color: badge.fg, textDecorationLine: row.kind === 'missed' ? 'line-through' : 'none' }}>{row.date.getDate()}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 16, fontFamily: fonts.title, color: titleColor }} numberOfLines={1}>{row.title}</Text>
                  <Text style={{ fontSize: 12, fontFamily: fonts.label, color: subColor }} numberOfLines={1}>{row.sub}</Text>
                </View>
                {row.kind === 'done' && row.sessionId ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={p.doneAction(WEEKDAY_LABELS[row.weekday])}
                    onPress={() => router.push({ pathname: '/history/[id]', params: { id: row.sessionId! } })}
                    style={[{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime }, solidShadow(colors.limeShadow, 4)]}
                  >
                    <Icon name="checkmark" size={22} color={colors.onAccent} />
                  </Pressable>
                ) : null}
                {row.kind === 'missed' && moveDay ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={p.moveTo(WEEKDAY_LABELS[moveDay])}
                    onPress={() => void moveMissed(row)}
                    style={[{ height: 44, paddingHorizontal: 12, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 2, borderColor: colors.missed.border }, solidShadow(colors.missed.border, 4)]}
                  >
                    <Text style={{ fontSize: 13, fontFamily: fonts.title, color: colors.missed.title }}>{p.moveTo(WEEKDAY_LABELS[moveDay].slice(0, 3))}</Text>
                  </Pressable>
                ) : null}
                {row.kind === 'today' && row.planIndex !== undefined ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={p.start}
                    onPress={() => void startDay(row.planIndex!)}
                    style={[{ height: 44, paddingHorizontal: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime }, solidShadow(colors.limeShadow, 4)]}
                  >
                    <Text style={{ fontSize: 15, fontFamily: fonts.title, color: colors.onAccent }}>{p.start}</Text>
                  </Pressable>
                ) : null}
                {row.kind === 'plan' && row.planIndex !== undefined ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={p.preview}
                    onPress={() => previewDay(row.planIndex!)}
                    style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetTint }}
                  >
                    <Icon name="chevron-forward" size={20} color={colors.violetText} />
                  </Pressable>
                ) : null}
              </View>
            </Reveal>
          );
        })}
      </View>

    </Screen>
  );
}

export default function PlanScreen() {
  return (
    <FocusFade>
      <PlanGate>{(data) => <Plan data={data} />}</PlanGate>
    </FocusFade>
  );
}
