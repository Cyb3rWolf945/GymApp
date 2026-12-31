import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import {
  HEAT_INTENSITY, HEAT_LEVEL_LABELS, type MapView, type MuscleId, type MuscleSet, type PartialAnswers, type SetRecord, type WeightPoint,
  dateKey, developmentScores, e1rmTrend, muscleLabel, muscleStats, muscleView, parseWeightKg, formatVolumeKg, periodTotals, personalRecords, streakDays, trainingWeekdays, trendChange, trendLifts, weeklyVolumes, weightTrend, weekdayOf,
} from '@gymapp/shared';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../../src/auth/AuthProvider';
import { fetchProfileAnswers } from '../../../src/profile/api';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { fetchFinishedSessions, fetchSets, fetchWeights, logWeight } from '../../../src/progress/api';
import { heatPaint } from '../../../src/progress/heat';
import { MuscleSheet } from '../../../src/progress/MuscleSheet';
import { VolumeChart } from '../../../src/progress/VolumeChart';
import { Reveal, useFirstVisit } from '../../../src/motion';
import { supabase } from '../../../src/supabase';
import { fonts, solidShadow, useTheme } from '../../../src/theme';
import { useWorkout } from '../../../src/workout/WorkoutProvider';
import { BodyFig, Button, Card, Chip, EmptyState, Icon, LineChart, ListItem, ResponsiveGrid, PageHeader, Screen, ScreenSkeleton, SegmentedControl, StatGrid, Text, TextField, useToast } from '../../../src/ui';

const t = en.home;
const p = t.progress;
const h = en.workout.history;

interface Row {
  id: string;
  title: string;
  date: string;
  startedAt: string;
  sets: number;
  volume: number;
}

const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Progress: body weight, personal records, strength trend, a muscle map and the workout history. */
function ProgressTab() {
  const first = useFirstVisit('progress');
  const router = useRouter();
  const { user } = useAuth();
  const { colors, radius, spacing } = useTheme();
  const toast = useToast();
  const { pending } = useWorkout();
  const [showWeightInput, setShowWeightInput] = useState(false);
  const [weightRange, setWeightRange] = useState<'1M' | '3M' | '1Y'>('3M');
  const [answers, setAnswers] = useState<PartialAnswers | null>(null);
  const [finishedSessions, setFinishedSessions] = useState<{ id: string; startedAt: string; finishedAt: string | null }[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [weights, setWeights] = useState<WeightPoint[]>([]);
  const [sets, setSets] = useState<{ records: SetRecord[]; muscleSets: MuscleSet[] }>({ records: [], muscleSets: [] });
  const [failed, setFailed] = useState(false);
  const [weightText, setWeightText] = useState('');
  const [weightError, setWeightError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [lift, setLift] = useState<string | null>(null);
  const [view, setView] = useState<MapView>('front');
  const [selected, setSelected] = useState<MuscleId | null>(null);
  // Choosing a muscle (a tap, or the sheet's arrows) also turns the map to the side that shows it.
  const selectMuscle = (m: MuscleId) => {
    setSelected(m);
    const v = muscleView(m, view); // stay on the side being shown when it draws the muscle
    if (v) setView(v);
  };
  const [period, setPeriod] = useState<7 | 30>(7);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [w, s, sessions, finished, profileAnswers] = await Promise.all([
        fetchWeights(user.id),
        fetchSets(user.id),
        supabase.from('workout_sessions').select('id,day_name,started_at').eq('user_id', user.id).not('finished_at', 'is', null).gte('started_at', new Date(Date.now() - 71 * 86_400_000).toISOString()).order('started_at', { ascending: false }).limit(200),
        fetchFinishedSessions(user.id),
        fetchProfileAnswers(user.id),
      ]);
      const list = (sessions.data ?? []) as { id: string; day_name: string | null; started_at: string }[];
      const { data: logs } = list.length ? await supabase.from('set_logs').select('session_id,weight_kg,reps').eq('is_warmup', false).in('session_id', list.map((x) => x.id)) : { data: [] };
      const agg = new Map<string, { sets: number; volume: number }>();
      for (const l of (logs ?? []) as { session_id: string; weight_kg: number | null; reps: number | null }[]) {
        const a = agg.get(l.session_id) ?? { sets: 0, volume: 0 };
        a.sets += 1;
        a.volume += Number(l.weight_kg ?? 0) * Number(l.reps ?? 0);
        agg.set(l.session_id, a);
      }
      setWeights(w);
      setSets(s);
      setFinishedSessions(finished);
      setAnswers(profileAnswers);
      setRows(
        list.map((x) => ({
          id: x.id,
          title: x.day_name ?? t.tabs.today,
          date: new Date(x.started_at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
          startedAt: x.started_at,
          sets: agg.get(x.id)?.sets ?? 0,
          volume: Math.round(agg.get(x.id)?.volume ?? 0),
        })),
      );
      setFailed(false);
    } catch {
      setFailed(true);
      setRows((r) => r ?? []);
    }
  }, [user]);
  // Load when the screen opens, when you come back to it, and whenever the queue of writes empties (a correction made in a past workout was saved), so records and charts recalculate.
  useFocusEffect(useCallback(() => void load(), [load]));
  useEffect(() => {
    if (pending === 0) void load();
  }, [pending, load]);

  const trend = useMemo(() => weightTrend(weights), [weights]);
  const change = trendChange(trend);
  const now = useMemo(() => new Date(), []);
  const schedule = useMemo(() => trainingWeekdays(answers?.daysPerWeek ?? 3, answers?.preferredDays ?? []), [answers]);
  const scheduleOn = useCallback(() => schedule, [schedule]);
  const finishedAt = useMemo(() => finishedSessions.flatMap((s) => (s.finishedAt ? [s.finishedAt] : [])), [finishedSessions]);
  const doneByDate = useMemo(() => new Set(finishedAt.map((f) => dateKey(new Date(f)))), [finishedAt]);
  const currentStreak = useMemo(() => streakDays(finishedAt, scheduleOn, now), [finishedAt, scheduleOn, now]);
  const bestStreak = useMemo(() => {
    let best = 0;
    for (const key of doneByDate) best = Math.max(best, streakDays(finishedAt, scheduleOn, new Date(`${key}T12:00:00`)));
    return best;
  }, [doneByDate, finishedAt, scheduleOn]);
  const latestMissed = useMemo(() => {
    if (!finishedAt.length || currentStreak > 0) return null;
    for (let i = 1; i <= 90; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
      if (schedule.includes(weekdayOf(d)) && !doneByDate.has(dateKey(d))) return d;
    }
    return null;
  }, [currentStreak, doneByDate, finishedAt.length, now, schedule]);
  const lostDays = latestMissed ? streakDays(finishedAt, scheduleOn, new Date(latestMissed.getFullYear(), latestMissed.getMonth(), latestMissed.getDate() - 1, 12)) : 0;
  const monthName = now.toLocaleDateString('en-US', { month: 'long' });
  const calendar = useMemo(() => {
    const year = now.getFullYear();
    const month = now.getMonth();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const count = Math.ceil((offset + days) / 7) * 7;
    const todayKey = dateKey(now);
    const firstDoneKey = doneByDate.size ? [...doneByDate].sort()[0]! : null;
    const hasHistory = doneByDate.size > 0;
    return Array.from({ length: count }, (_, i) => {
      const date = new Date(year, month, 1 - offset + i, 12);
      const key = dateKey(date);
      const inMonth = date.getMonth() === month;
      const done = doneByDate.has(key);
      const today = key === todayKey;
      const plannedDay = schedule.includes(weekdayOf(date));
      const missed = inMonth && !done && !today && plannedDay && hasHistory && firstDoneKey !== null && key >= firstDoneKey && key < todayKey;
      const plan = inMonth && !done && !today && !missed && plannedDay && key > todayKey;
      const state = !inMonth ? 'out' : done ? 'done' : missed ? 'missed' : today ? 'today' : plan ? 'plan' : 'rest';
      return { key, day: date.getDate(), state } as const;
    });
  }, [doneByDate, now, schedule]);
  const monthDone = calendar.filter((c) => c.state === 'done').length;
  const monthMissed = calendar.filter((c) => c.state === 'missed').length;
  const latestWeight = weights.length ? weights[weights.length - 1]!.kg : null;
  const goalKg = typeof answers?.targetWeightKg === 'number' && answers.targetWeightKg > 0 ? answers.targetWeightKg : null;
  const rangeDays = weightRange === '1M' ? 30 : weightRange === '3M' ? 90 : 365;
  const weightSeries = useMemo(() => {
    const cutoff = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - rangeDays, 12));
    return weightTrend(weights.filter((w) => w.date >= cutoff));
  }, [now, rangeDays, weights]);
  const rangeChange = trendChange(weightSeries);
  const prs = useMemo(() => personalRecords(sets.records), [sets.records]);
  const lifts = useMemo(() => trendLifts(sets.records), [sets.records]);
  const activeLift = lift ?? lifts[0]?.slug ?? null;
  const liftTrend = useMemo(() => (activeLift ? e1rmTrend(sets.records, activeLift) : []), [sets.records, activeLift]);
  const liftName = lifts.find((l) => l.slug === activeLift)?.name ?? '';
  const weeks = useMemo(() => weeklyVolumes(rows ?? [], new Date()), [rows]);
  const hasVolume = weeks.some((w) => w.volume > 0);
  const development = useMemo(() => developmentScores(sets.muscleSets, sets.records), [sets.muscleSets, sets.records]);
  const strongest = development.top[0] ? muscleLabel(development.top[0]) : null;
  const stats = useMemo(() => muscleStats(sets.muscleSets, new Date(), period), [sets.muscleSets, period]);
  const trained = [...stats.values()].filter((s) => s.sets > 0).sort((a, b) => b.sets - a.sets);

  const totals = useMemo(() => periodTotals(rows ?? [], new Date(), period), [rows, period]);
  const periodStats = [
    { icon: 'barbell-outline' as const, value: String(totals.workouts), label: p.statWorkouts },
    { icon: 'speedometer-outline' as const, value: formatVolumeKg(totals.volume), label: p.statVolume },
    { icon: 'trophy-outline' as const, value: String(prs.length), label: p.statRecords },
    { icon: 'scale-outline' as const, value: change === null ? '–' : `${change > 0 ? '+' : ''}${change.toFixed(1)} kg`, label: p.statWeight },
  ];

  const weightKg = parseWeightKg(weightText);

  const saveWeight = async () => {
    if (weightKg === null || !user) return;
    setSaving(true);
    setWeightError(null);
    const ok = await logWeight(user.id, weightKg);
    setSaving(false);
    if (!ok) return setWeightError(p.weightSaveError);
    setWeightText('');
    toast.show(p.weightSaved, 'success');
    void load();
  };

  const empty = rows !== null && rows.length === 0 && weights.length === 0 && sets.records.length === 0 && !failed;
  const streakTitle = currentStreak > 0 ? p.streak.activeTitle(currentStreak) : latestMissed ? p.streak.endedTitle : p.streak.noneTitle;
  const lostLabel = latestMissed ? latestMissed.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }) : '';
  const streakSub = currentStreak > 0 ? p.streak.activeSub(bestStreak) : latestMissed ? p.streak.endedSub(lostDays, lostLabel, bestStreak) : p.streak.noneSub;
  const bodyMeta = latestWeight !== null && strongest ? p.bodyCard.meta(latestWeight, strongest) : latestWeight !== null ? `${latestWeight.toFixed(1)} kg` : strongest ?? p.bodyCard.empty;
  const weightAvg = weightSeries.length ? weightSeries[weightSeries.length - 1]!.avg : null;
  const calendarRows = Array.from({ length: calendar.length / 7 }, (_, w) => calendar.slice(w * 7, w * 7 + 7));

  return (
    <Screen variant="dashboard" style={{ flexGrow: 1 }} onRefresh={load}>
        <PageHeader title={t.progressTitle} />
        {rows === null ? <ScreenSkeleton title={false} label={en.common.loading} /> : null}
        {failed ? <EmptyState kind="error" title={p.loadError} actionLabel={en.common.retry} onAction={() => void load()} /> : null}

        {empty ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState kind="workout" title={t.progressEmptyTitle} body={t.progressEmptyBody} actionLabel={t.startWorkout} onAction={() => router.push('/')} />
          </View>
        ) : null}

        {rows !== null && !failed && !empty ? (
          <>
            <Reveal first={first} index={0}>
              <View testID="streak-card" style={[{ backgroundColor: colors.coral, borderRadius: 28, padding: 14, gap: 10 }, solidShadow(colors.coralDeep, 6)]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Icon name="flame" size={40} color={colors.onAccent} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 24, lineHeight: 27, fontFamily: fonts.title, color: colors.onAccent }}>{streakTitle}</Text>
                    <Text style={{ fontSize: 13, lineHeight: 18, fontFamily: fonts.label, color: colors.onAccent, opacity: 0.78 }}>{streakSub}</Text>
                  </View>
                  <View style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.card }}>
                    <Text style={{ fontSize: 13, fontFamily: fonts.title, color: colors.ink }}>{monthName}</Text>
                  </View>
                </View>
                <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 10, gap: 6 }}>
                  <View style={{ flexDirection: 'row', gap: 5 }}>
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                      <Text key={`${d}-${i}`} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontFamily: fonts.title, color: colors.muted }}>{d}</Text>
                    ))}
                  </View>
                  <View accessibilityRole="image" accessibilityLabel={p.streak.calendarLabel(monthName, monthDone, monthMissed)} style={{ gap: 5 }}>
                    {calendarRows.map((week, wi) => (
                      <View key={wi} style={{ flexDirection: 'row', gap: 5 }}>
                        {week.map((cell) => {
                          const look =
                            cell.state === 'done' ? { bg: colors.violet, fg: colors.onViolet, border: 0, borderColor: 'transparent' }
                              : cell.state === 'missed' ? { bg: colors.onAccent, fg: colors.missed.stripe, border: 0, borderColor: 'transparent' }
                                : cell.state === 'today' ? { bg: colors.lime, fg: colors.onAccent, border: 0, borderColor: 'transparent' }
                                  : cell.state === 'plan' ? { bg: 'transparent', fg: colors.violetText, border: 2, borderColor: colors.violetShadow }
                                    : cell.state === 'out' ? { bg: 'transparent', fg: colors.tertiaryLabel, border: 0, borderColor: 'transparent' }
                                      : { bg: 'transparent', fg: colors.muted, border: 0, borderColor: 'transparent' };
                          return (
                            <View key={cell.key} style={{ flex: 1, aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: look.bg, borderWidth: look.border, borderColor: look.borderColor }}>
                              {cell.state === 'missed' ? (
                                <View pointerEvents="none" style={{ position: 'absolute' }}>
                                  <Icon name="close" size={18} color={colors.missed.stripe} />
                                </View>
                              ) : null}
                              <Text style={{ fontSize: 13, fontFamily: fonts.title, color: look.fg, textDecorationLine: cell.state === 'missed' ? 'line-through' : 'none' }}>{cell.day}</Text>
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                    {([
                      ['done', p.streak.legend.done, colors.violet],
                      ['missed', p.streak.legend.missed, colors.onAccent],
                      ['plan', p.streak.legend.planned, 'transparent'],
                      ['today', p.streak.legend.today, colors.lime],
                    ] as const).map(([key, label, fill]) => (
                      <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: fill, borderWidth: key === 'plan' ? 2 : 0, borderColor: colors.violetShadow }} />
                        <Text style={{ fontSize: 11, fontFamily: fonts.label, color: colors.muted }}>{label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </Reveal>

            <Reveal first={first} index={1}>
              <Pressable
                testID="body-card"
                accessibilityRole="button"
                accessibilityLabel={p.bodyCard.action}
                onPress={() => router.push('/body' as never)}
                style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.violet, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 14 }, solidShadow(colors.violetDeep, 5)]}
              >
                <View style={{ width: 40, height: 80, flexShrink: 0, marginVertical: -6 }}>
                  <BodyFig kg={latestWeight ?? 78} sex={answers?.sex} tone="white" heat="push" width={40} height={80} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 18, lineHeight: 23, fontFamily: fonts.title, color: colors.onViolet }}>{p.bodyCard.title}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, fontFamily: fonts.label, color: colors.onViolet, opacity: 0.85 }}>{bodyMeta}</Text>
                </View>
                <Icon name="chevron-forward" size={22} color={colors.onViolet} />
              </Pressable>
            </Reveal>

            <Reveal first={first} index={2}>
              <Card style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={p.logWeight} onPress={() => setShowWeightInput((v) => !v)} style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, lineHeight: 16, fontFamily: fonts.label, color: colors.muted }}>{p.weightTitle}</Text>
                    {weightAvg !== null ? (
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                        <Text style={{ fontSize: 24, lineHeight: 27, fontFamily: fonts.title, color: colors.ink }}>{`${weightAvg.toFixed(1)} kg`}</Text>
                        {rangeChange !== null ? <Text style={{ fontSize: 14, fontFamily: fonts.label, color: rangeChange > 0 ? colors.coral : colors.teal }}>{p.weightDelta(rangeChange)}</Text> : null}
                      </View>
                    ) : null}
                  </Pressable>
                  <View accessibilityRole="radiogroup" accessibilityLabel={p.weightRangeLabel} style={{ flexDirection: 'row', backgroundColor: colors.violetTint, borderRadius: 14, padding: 3 }}>
                    {(['1M', '3M', '1Y'] as const).map((r) => {
                      const on = weightRange === r;
                      return (
                        <Pressable
                          key={r}
                          accessibilityRole="radio"
                          accessibilityLabel={p.weightRanges[r]}
                          accessibilityState={{ checked: on }}
                          aria-checked={on}
                          onPress={() => setWeightRange(r)}
                          style={{ height: 36, minWidth: 44, paddingHorizontal: 8, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.ink : 'transparent' }}
                        >
                          <Text style={{ fontSize: 13, fontFamily: fonts.title, color: on ? colors.onSpotlight : colors.muted }}>{p.weightRanges[r]}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                {weightSeries.length === 0 ? (
                  <Text tone="muted">{p.weightEmpty}</Text>
                ) : (
                  <LineChart values={weightSeries.map((x) => x.avg)} dots={weightSeries.map((x) => x.kg)} label={p.weightChart(weightSeries.length)} reference={goalKg ? { value: goalKg, label: p.goalLabel(goalKg) } : null} color={colors.violet} height={70} guides={false} />
                )}
                {showWeightInput ? (
                  <View style={{ gap: spacing.sm }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                      <TextField
                        value={weightText}
                        onChangeText={setWeightText}
                        placeholder={p.weightPlaceholder}
                        keyboardType="decimal-pad"
                        accessibilityLabel={p.weightPlaceholder}
                        style={{ flex: 1, minHeight: 48, minWidth: 0 }}
                      />
                      <View style={{ flexShrink: 0 }}>
                        <Button label={p.logWeight} loading={saving} disabled={weightKg === null} onPress={() => void saveWeight()} />
                      </View>
                    </View>
                    {weightError ? <Text tone="danger" accessibilityRole="alert">{weightError}</Text> : null}
                  </View>
                ) : null}
              </Card>
            </Reveal>
          </>
        ) : null}

        {rows !== null && !failed ? (
          <View style={{ gap: spacing.md }}>
            <SegmentedControl
              label={p.periodLabel}
              value={String(period) as '7' | '30'}
              options={[{ value: '7', label: p.period7 }, { value: '30', label: p.period30 }]}
              onChange={(v) => setPeriod(v === '7' ? 7 : 30)}
            />
            <StatGrid stats={periodStats} />
          </View>
        ) : null}

        <ResponsiveGrid gap={spacing.xl} columns={{ expanded: 2 }}>

        {rows !== null && !failed ? (
          <Reveal first={first} index={1}>
          <Card style={{ gap: spacing.xs }}>
            <Text variant="heading">{p.prsTitle}</Text>
            {prs.length === 0 ? (
              <Text tone="muted">{p.prsEmpty}</Text>
            ) : (
              <>
                {prs.slice(0, 8).map((r) => (
                  <ListItem key={r.slug} title={r.name} subtitle={p.prLine(r.weightKg, r.reps, shortDate(r.date))} trailing={<Text variant="bodyStrong">{p.prValue(r.e1rm)}</Text>} onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: r.slug } })} />
                ))}
                <Text variant="small" tone="muted">{p.prNote}</Text>
              </>
            )}
          </Card>
          </Reveal>
        ) : null}

        {rows !== null && !failed ? (
          <Reveal first={first} index={2}>
          <Card style={{ gap: spacing.sm }}>
            <Text variant="heading">{p.trendTitle}</Text>
            {lifts.length === 0 ? (
              <Text tone="muted">{p.trendEmpty}</Text>
            ) : (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {lifts.map((l) => (
                    <Chip key={l.slug} label={l.name} selected={l.slug === activeLift} onPress={() => setLift(l.slug)} />
                  ))}
                </View>
                {liftTrend.length > 0 ? (
                  <>
                    <Text tone="muted">{p.trendNow(liftTrend[liftTrend.length - 1].e1rm)}</Text>
                    <LineChart values={liftTrend.map((x) => x.e1rm)} label={p.trendChart(liftName, liftTrend.length)} />
                  </>
                ) : null}
              </>
            )}
          </Card>
          </Reveal>
        ) : null}

        {rows !== null && !failed ? (
          <Reveal first={first} index={3}>
          <Card style={{ gap: spacing.sm }}>
            <Text variant="heading">{p.volumeTitle}</Text>
            {!hasVolume ? <Text tone="muted">{p.volumeEmpty}</Text> : <VolumeChart weeks={weeks} />}
          </Card>
          </Reveal>
        ) : null}

        {rows !== null && !failed ? (
          <Reveal first={first} index={4}>
          <Card style={{ gap: spacing.sm }} testID="weekly-map">
            <Text variant="heading">{period === 7 ? p.mapTitle : p.mapTitle30}</Text>
            <Text tone="muted">{period === 7 ? p.mapBody : p.mapBody30}</Text>
            <View testID="heat-legend" accessible={false} importantForAccessibility="no-hide-descendants" style={{ gap: spacing.xs }}>
              <Text variant="small" tone="muted">{p.legendTitle}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs }}>
                {HEAT_LEVEL_LABELS.map((label, i) => {
                  const paint = heatPaint(HEAT_INTENSITY[i], colors.heat);
                  return (
                    <View key={label} style={{ flex: 1, gap: 2, alignItems: 'center' }}>
                      <View style={{ alignSelf: 'stretch', height: 8, borderRadius: radius.pill, backgroundColor: paint.fill }} />
                      <Text variant="small" tone="muted">{label}</Text>
                    </View>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="small" tone="muted">{p.legendLess}</Text>
                <Text variant="small" tone="muted">{p.legendMore}</Text>
              </View>
            </View>
            <Text variant="bodyStrong">{period === 7 ? p.mapListTitle : p.mapListTitle30}</Text>
            {trained.length === 0 ? (
              <Text tone="muted">{period === 7 ? p.noSets : p.noSets30}</Text>
            ) : (
              <View testID="muscles-worked-list">
                {trained.map((s) => <ListItem key={s.muscle} title={muscleLabel(s.muscle)} subtitle={p.sets(s.sets)} onPress={() => selectMuscle(s.muscle)} />)}
              </View>
            )}
          </Card>
          </Reveal>
        ) : null}
        </ResponsiveGrid>


        {rows && !failed && rows.length > 0 ? (
          <Card style={{ gap: spacing.xs }}>
            <Text variant="heading">{h.title}</Text>
            {rows.slice(0, 30).map((r) => (
              <ListItem key={r.id} title={`${r.date} · ${r.title}`} subtitle={h.sessionLine(r.sets, r.volume)} onPress={() => router.push(`/history/${r.id}`)} menu={[{ label: en.common.openItem, onPress: () => router.push(`/history/${r.id}`) }]} />
            ))}
          </Card>
        ) : null}
      <MuscleSheet muscle={selected} view={view} period={period} muscleSets={sets.muscleSets} onSelect={selectMuscle} onClose={() => setSelected(null)} />
    </Screen>
  );
}

/** The screen, cross-fading in each time its tab is shown. */
export default function ProgressScreen() {
  return (
    <FocusFade>
      <ProgressTab />
    </FocusFade>
  );
}
