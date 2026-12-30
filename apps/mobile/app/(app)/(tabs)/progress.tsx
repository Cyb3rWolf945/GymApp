import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  HEAT_INTENSITY, HEAT_LEVEL_LABELS, type MapView, type MuscleId, type MuscleSet, type SetRecord, type WeightPoint,
  developmentScores, e1rmTrend, muscleLabel, muscleStats, muscleView, parseWeightKg, formatVolumeKg, periodTotals, personalRecords, trendChange, trendLifts, weeklyVolumes, weightTrend,
} from '@gymapp/shared';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../../src/auth/AuthProvider';
import { fetchProfileAnswers } from '../../../src/profile/api';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { fetchSets, fetchWeights, logWeight } from '../../../src/progress/api';
import { BodyHero } from '../../../src/progress/BodyHero';
import { heatPaint } from '../../../src/progress/heat';
import { MuscleSheet } from '../../../src/progress/MuscleSheet';
import { VolumeChart } from '../../../src/progress/VolumeChart';
import { Reveal, useFirstVisit } from '../../../src/motion';
import { supabase } from '../../../src/supabase';
import { useTheme } from '../../../src/theme';
import { useWorkout } from '../../../src/workout/WorkoutProvider';
import { Button, Card, Chip, EmptyState, LineChart, ListItem, ResponsiveGrid, PageHeader, Screen, ScreenSkeleton, SegmentedControl, StatGrid, Text, TextField, useToast } from '../../../src/ui';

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
  const [rows, setRows] = useState<Row[] | null>(null);
  const [weights, setWeights] = useState<WeightPoint[]>([]);
  const [sets, setSets] = useState<{ records: SetRecord[]; muscleSets: MuscleSet[] }>({ records: [], muscleSets: [] });
  const [failed, setFailed] = useState(false);
  // The goal weight from the profile, drawn as a dashed line on the weight chart (none until there is one).
  const [goalKg, setGoalKg] = useState<number | null>(null);
  useEffect(() => {
    if (!user) return;
    let live = true;
    void fetchProfileAnswers(user.id).then((a) => live && setGoalKg(typeof a?.targetWeightKg === 'number' && a.targetWeightKg > 0 ? a.targetWeightKg : null));
    return () => {
      live = false;
    };
  }, [user]);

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
      const [w, s, sessions] = await Promise.all([
        fetchWeights(user.id),
        fetchSets(user.id),
        supabase.from('workout_sessions').select('id,day_name,started_at').eq('user_id', user.id).not('finished_at', 'is', null).gte('started_at', new Date(Date.now() - 71 * 86_400_000).toISOString()).order('started_at', { ascending: false }).limit(200),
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
  const prs = useMemo(() => personalRecords(sets.records), [sets.records]);
  const lifts = useMemo(() => trendLifts(sets.records), [sets.records]);
  const activeLift = lift ?? lifts[0]?.slug ?? null;
  const liftTrend = useMemo(() => (activeLift ? e1rmTrend(sets.records, activeLift) : []), [sets.records, activeLift]);
  const liftName = lifts.find((l) => l.slug === activeLift)?.name ?? '';
  const weeks = useMemo(() => weeklyVolumes(rows ?? [], new Date()), [rows]);
  const hasVolume = weeks.some((w) => w.volume > 0);
  const development = useMemo(() => developmentScores(sets.muscleSets, sets.records), [sets.muscleSets, sets.records]);
  const developmentBefore = useMemo(() => developmentScores(sets.muscleSets, sets.records, new Date(Date.now() - 28 * 86_400_000)), [sets.muscleSets, sets.records]);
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

        {rows !== null && !failed ? (
          <Reveal first={first} index={0}>
            <BodyHero muscleSets={sets.muscleSets} development={development} before={developmentBefore} selected={selected} onSelect={selectMuscle} weightKg={weights[weights.length - 1]?.kg ?? null} />
          </Reveal>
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
          <Reveal first={first} index={0}>
          <Card style={{ gap: spacing.sm }}>
            <Text variant="heading">{p.weightTitle}</Text>
            {trend.length === 0 ? (
              <Text tone="muted">{p.weightEmpty}</Text>
            ) : (
              <>
                <Text tone="muted">{p.weightNow(trend[trend.length - 1].avg)}</Text>
                {change !== null ? <Text variant="small" tone="muted">{p.weightChange(change)}</Text> : null}
                <LineChart values={trend.map((x) => x.avg)} dots={trend.map((x) => x.kg)} label={p.weightChart(trend.length)} reference={goalKg ? { value: goalKg, label: p.goalLabel(goalKg) } : null} />
              </>
            )}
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
          </Card>
          </Reveal>
        ) : null}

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
              trained.map((s) => <ListItem key={s.muscle} title={muscleLabel(s.muscle)} subtitle={p.sets(s.sets)} onPress={() => selectMuscle(s.muscle)} />)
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
