import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildShareCard, detectPRs, effortScore, pickLine, seedOf, shareCardText, volumeByExercise, volumeKg } from '@gymapp/shared';
import { PopIn, ScreenTransition, useCelebrateOnce, useChunkyPress, useCountUp, useFeedback } from '../../src/motion';
import { useCoach } from '../../src/coach/useCoach';
import { en } from '../../src/copy/en';
import { useTabBarInset } from '../../src/nav/tabBarState';
import { supabase } from '../../src/supabase';
import { shareSummary } from '../../src/workout/shareImage';
import { CONTENT_MAX_WIDTH, DEPTH, fonts, solidShadow, useTheme } from '../../src/theme';
import { Button, Card, Celebration, Text, TextField, useToast } from '../../src/ui';
import { DoneHeader, EffortMeter, FeelCard, StatTiles } from '../../src/workout/DoneBlocks';
import { useWorkout } from '../../src/workout/WorkoutProvider';

const t = en.workout.summary;
// Too easy, Easy, Just right, Hard: the stored scale runs 1 (very hard) to 5 (too easy).
const RATINGS = [5, 4, 3, 2].map((v) => ({ value: String(v), label: t.ratings[v - 1] }));

/** A new record pops in once (never again when the screen re-renders or is opened later). */
function PrPop({ id, children }: { id: string; children: ReactNode }) {
  const once = useCelebrateOnce(id);
  return <PopIn active={once}>{children}</PopIn>;
}

/** After a workout: PR celebration, totals, and optional feedback (rating + short note). */
export default function WorkoutSummary() {
  const { active, hydrated, pending, close } = useWorkout();
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const inset = useTabBarInset();
  const topInset = useSafeAreaInsets().top;
  const { style, kind } = useCoach();
  const feedback = useFeedback();
  const [rating, setRating] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [sharing, setSharing] = useState(false);

  const stats = useMemo(() => {
    if (!active) return null;
    const minutes = Math.max(1, Math.round((Date.parse(active.finishedAt ?? new Date().toISOString()) - Date.parse(active.startedAt)) / 60000));
    return {
      prs: detectPRs(active.logged, new Map(Object.entries(active.previousBest))),
      sets: active.logged.filter((l) => !l.warmup).length,
      minutes,
      volume: Math.round(volumeKg(active.logged)),
      planned: active.planned.reduce((n, p) => n + p.sets, 0),
      bestKg: Math.max(0, ...active.logged.filter((l) => !l.warmup).map((l) => l.weightKg)),
      bestReps: Math.max(0, ...active.logged.filter((l) => !l.warmup).map((l) => l.reps)),
      rpes: active.logged.filter((l) => !l.warmup).map((l) => l.rpe),
    };
  }, [active]);

  // The moment of a personal record: the success tap, once, when the summary opens (phones only).
  const hasPr = (stats?.prs.length ?? 0) > 0;
  useEffect(() => {
    if (hasPr) feedback('pr');
  }, [hasPr, feedback]);

  // The big numbers count up when the summary appears (reduced motion: the final value at once).
  const countedSets = useCountUp(stats?.sets ?? 0);
  const countedMinutes = useCountUp(stats?.minutes ?? 0);
  const countedVolume = useCountUp(stats?.volume ?? 0);

  if (!hydrated) return null;
  if (!active || !stats) return <Redirect href="/" />;
  const nameOf = (slug: string) => active.planned.find((p) => p.slug === slug)?.name ?? slug;

  const leave = () => {
    close();
    router.replace('/');
  };

  // The card people can share as an image: the day, three big numbers and up to three new records.
  const share = async () => {
    const k = t.shareCard;
    const card = buildShareCard(
      {
        title: active.dayName,
        sets: stats.sets,
        minutes: stats.minutes,
        volumeKg: stats.volume,
        prs: stats.prs.map((p) => ({ name: nameOf(p.slug), e1rm: p.e1rm, previous: p.previous })),
        dateText: new Date(active.finishedAt ?? Date.now()).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
        exercises: volumeByExercise(active.logged, nameOf),
      },
      { sets: k.sets, minutes: k.minutes, volume: k.volume, fallbackTitle: k.fallbackTitle },
    );
    setSharing(true);
    const outcome = await shareSummary(card, { brand: k.brand, recordsTitle: k.recordsTitle, recordLine: k.record, topTitle: k.topTitle, topLine: k.topLine, badge: k.badge, headline: k.fallbackTitle }, shareCardText(card, k.record, k.brand));
    setSharing(false);
    if (outcome === 'downloaded') toast.show(t.shareDownloaded, 'success');
    else if (outcome === 'failed') toast.show(t.shareError, 'error');
  };

  // Done sends the rating and note, when there are any, then goes back to Today.
  const done = async () => {
    if (error || (!rating[0] && !note.trim())) return leave();
    setBusy(true);
    const { error: e } = await supabase.functions.invoke('workout-feedback', {
      body: { sessionId: active.id, rating: rating[0] ? Number(rating[0]) : undefined, note: note.trim() || undefined },
    });
    setBusy(false);
    if (e) return setError(true);
    toast.show(t.thanks, 'success');
    leave();
  };

  const record = stats.prs[0];
  const score = effortScore(rating[0] ? Number(rating[0]) : undefined, stats.rpes);
  const say = rating[0]
    ? { line: en.coach.feelLines[Number(rating[0])], under: record ? t.newBest(nameOf(record.slug), record.weightKg, record.reps) : t.allIn }
    : { line: record ? t.newBest(nameOf(record.slug), record.weightKg, record.reps) : t.allIn, under: t.tellMe };

  // On a phone the hero sits under the status bar; on the desktop web there is no inset, so it keeps the mockup's 52 px.
  const heroTop = topInset === 0 ? 52 : topInset + 16;
  const column = { width: '100%', maxWidth: CONTENT_MAX_WIDTH.reading, alignSelf: 'center' } as const;

  return (
    <ScreenTransition>
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.page }}>
        {hasPr ? <Celebration /> : null}
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: inset }} keyboardShouldPersistTaps="handled">
          <View style={column}>
            <DoneHeader
              kind={kind}
              topInset={heroTop}
              title={pickLine(en.coach.summaryTitle, style, seedOf(active.id))}
              subtitle={`${active.dayName} · ${new Date(active.finishedAt ?? Date.now()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}`}
              line={say.line}
              under={say.under}
            />
            <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 12 }}>
              <StatTiles
                tiles={[
                  { label: t.tiles.time, value: t.minutes(countedMinutes) },
                  { label: t.tiles.lifted, value: t.kg(countedVolume) },
                  { label: t.tiles.sets, value: `${countedSets}/${stats.planned}` },
                  { label: t.tiles.best, value: stats.bestKg > 0 ? t.kg(stats.bestKg) : t.reps(stats.bestReps), highlight: true },
                ]}
              />
              <EffortMeter score={score} />

              {stats.prs.map((p) => (
                <PrPop key={p.slug} id={`${active.id}:${p.slug}`}>
                  <Card style={{ gap: spacing.xs, borderColor: colors.accentBorder }}>
                    <Text variant="heading" tone="accent">{t.pr(nameOf(p.slug), p.e1rm)}</Text>
                    <Text tone="muted">{pickLine(en.coach.prCheer, style, seedOf(p.slug))}</Text>
                    <Text tone="muted">{t.prDelta(Math.round((p.e1rm - p.previous) * 10) / 10)}</Text>
                  </Card>
                </PrPop>
              ))}
              {pending > 0 ? <Text variant="small" tone="muted">{t.offline}</Text> : null}

              <FeelCard options={RATINGS} value={rating} onChange={setRating} />
              <TextField multiline maxLength={280} value={note} placeholder={t.notePlaceholder} accessibilityLabel={t.notePlaceholder} onChangeText={setNote} />
              {error ? <Text tone="danger" accessibilityRole="alert">{t.saveError}</Text> : null}
            </View>
          </View>
        </ScrollView>

        <View style={{ alignItems: 'center', backgroundColor: colors.page }}>
          <View style={[column, { paddingHorizontal: 20, paddingBottom: Math.max(inset, 20), paddingTop: 6, gap: 6 }]}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <FooterButton label={t.postWin} icon onPress={() => router.push({ pathname: '/community', params: { share: '1' } })} />
              <FooterButton label={error ? t.leave : t.done} primary loading={busy} onPress={() => void done()} />
            </View>
            <Button label={t.share} variant="ghost" size="small" loading={sharing} onPress={() => void share()} />
          </View>
        </View>
      </SafeAreaView>
    </ScreenTransition>
  );
}

/** One of the two chunky footer buttons: the soft violet "Post win" and the lime "Done". */
function FooterButton({ label, primary = false, icon = false, loading = false, onPress }: { label: string; primary?: boolean; icon?: boolean; loading?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const press = useChunkyPress(DEPTH.card);
  const bg = primary ? colors.lime : colors.violetTint;
  const fg = primary ? colors.onAccent : colors.violetText;
  const shadow = primary ? colors.limeShadow : colors.violetShadow;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled: loading }}
      disabled={loading}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[primary ? { flex: 1 } : null, { minHeight: 58, marginBottom: DEPTH.card, transform: [{ translateY: press.translateY }] }]}
    >
      <View
        style={{
          flex: 1,
          minHeight: 58,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingHorizontal: 18,
          borderRadius: 18,
          backgroundColor: bg,
          ...solidShadow(shadow, press.shadow),
          opacity: loading ? 0.5 : 1,
        }}
      >
        {icon ? (
          <Text accessibilityRole="none" aria-hidden style={{ color: fg, fontFamily: fonts.title, fontSize: 17, fontWeight: '900', lineHeight: 20 }}>↑</Text>
        ) : null}
        <Text style={{ color: fg, fontFamily: fonts.title, fontSize: primary ? 18 : 15, lineHeight: primary ? 23 : 19, fontWeight: '900' }}>{label}</Text>
      </View>
    </Pressable>
  );
}
