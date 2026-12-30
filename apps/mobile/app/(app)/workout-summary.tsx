import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { buildShareCard, detectPRs, effortScore, pickLine, seedOf, shareCardText, volumeByExercise, volumeKg } from '@gymapp/shared';
import { PopIn, useCelebrateOnce, useCountUp } from '../../src/motion';
import { useCoach } from '../../src/coach/useCoach';
import { en } from '../../src/copy/en';
import { supabase } from '../../src/supabase';
import { shareSummary } from '../../src/workout/shareImage';
import { useFeedback } from '../../src/motion';
import { useTheme } from '../../src/theme';
import { Button, Card, Celebration, ChipGroup, Screen, Text, TextField, useToast } from '../../src/ui';
import { DoneHeader, EffortMeter, StatTiles } from '../../src/workout/DoneBlocks';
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

  return (
    <Screen
      keyboardTaps
      footer={
        <>
          <Button label={error ? t.leave : t.done} loading={busy} onPress={() => void done()} />
          <Button label={t.share} variant="secondary" onPress={() => router.push({ pathname: '/community', params: { share: '1' } })} />
          <Button label={t.shareImage} variant="ghost" loading={sharing} onPress={() => void share()} />
        </>
      }
    >
        {hasPr ? <Celebration /> : null}
        <DoneHeader
          kind={kind}
          title={pickLine(en.coach.summaryTitle, style, seedOf(active.id))}
          subtitle={`${active.dayName} · ${new Date(active.finishedAt ?? Date.now()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}`}
          line={say.line}
          under={say.under}
        />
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

        <View style={{ gap: spacing.md }}>
          <Text variant="heading">{t.feedbackTitle}</Text>
          <ChipGroup options={RATINGS} value={rating} onChange={setRating} />
          <TextField multiline maxLength={280} value={note} placeholder={t.notePlaceholder} accessibilityLabel={t.notePlaceholder} onChangeText={setNote} />
          {error ? <Text tone="danger" accessibilityRole="alert">{t.saveError}</Text> : null}
        </View>
    </Screen>
  );
}
