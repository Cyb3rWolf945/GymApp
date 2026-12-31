import { trackEvent } from '../../src/analytics/track';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { coachReaction, firstBarbellCompound, formatRest, isRecordSet, nextPosition, platesPerSide, prefillSet, setLine, toUnit, warmupSets, canLogSet } from '@gymapp/shared';
import { useCoach } from '../../src/coach/useCoach';
import { en } from '../../src/copy/en';
import { useBreakpoint, useTheme } from '../../src/theme';
import { BottomSheet, Button, Card, ChipGroup, Screen, Text, WheelField } from '../../src/ui';
import { PageTour } from '../../src/tour/PageTour';
import { CoachCard } from '../../src/workout/CoachCard';
import { RestRing } from '../../src/workout/RestRing';
import { SetRow } from '../../src/workout/SetRow';
import { usePlateConfig } from '../../src/workout/plateSettings';
import { useWorkout } from '../../src/workout/WorkoutProvider';

const t = en.workout;
const RPE_OPTIONS = ['6', '7', '8', '9', '10'].map((v) => ({ value: v, label: v }));

interface StepperProps {
  label: string;
  unit: string;
  value: number;
  step: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}

/** The compact − / + stepper of the workout: a small card with the value in the middle, like the mockup. Tapping the value opens the wheel. */
function NumStepper({ label, unit, value, step, min = 0, max = 1000, onChange }: StepperProps) {
  const { colors, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const btn = (sign: -1 | 1, text: string, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} ${label}`}
      onPress={() => onChange(clamp(value + sign * step))}
      style={{
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.violetTint,
        boxShadow: `0px 4px 0px 0px ${colors.violetShadow}`,
      }}
    >
      <Text style={{ fontSize: 24, lineHeight: 26, fontWeight: '900', color: colors.violetText }}>{text}</Text>
    </Pressable>
  );
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.card,
        borderRadius: 22,
        padding: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: `0px 5px 0px 0px ${colors.cardShadow}`,
      }}
    >
      {btn(-1, '−', 'Decrease')}
      <Pressable
        testID={`stepper-value-${label}`}
        accessibilityRole="button"
        accessibilityLabel={en.common.wheel.choose(label)}
        accessibilityValue={{ text: `${value} ${unit}` }}
        hitSlop={8}
        onPress={() => setOpen(true)}
        style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center' }}
      >
        <Text style={{ fontSize: 24, lineHeight: 24, fontWeight: '900', color: colors.text }}>{`${value} `}<Text style={{ fontSize: 12, fontWeight: '800', color: colors.muted }}>{unit}</Text></Text>
      </Pressable>
      {btn(1, '+', 'Increase')}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label} closeLabel={en.common.close} dialogFrom="medium" dialogMaxWidth={360}>
        <View style={{ gap: spacing.lg }}>
          <WheelField label={label} value={clamp(value)} min={min} max={max} step={step} format={(v) => `${v} ${unit}`} onChange={onChange} rows={5} />
          <Button label={en.common.wheel.done} onPress={() => setOpen(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

/** The active workout: pre-filled set, log in one tap, rest timer after each set. */
export default function WorkoutScreen() {
  const { active, hydrated, logSet, undoLast, finish } = useWorkout();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const coach = useCoach();
  // The set just logged: the coach talks about it until the numbers for the next one are changed.
  const [justLogged, setJustLogged] = useState<{ slug: string; weightKg: number; reps: number; next: number; record: boolean } | null>(null);
  const wide = useBreakpoint() === 'expanded';
  const { config: plateCfg } = usePlateConfig();
  const [platesOpen, setPlatesOpen] = useState(false);
  const [warmupSkipped, setWarmupSkipped] = useState(false);

  const pos = useMemo(() => (active ? nextPosition(active.planned, active.logged) : null), [active]);
  const exercise = active && pos ? active.planned[pos.exercise] : null;

  // Values for the next set. Reset to the pre-fill whenever the position changes.
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(0);
  const [rpe, setRpe] = useState<string[]>([]);
  const key = pos ? `${pos.exercise}:${pos.set}` : 'done';
  useEffect(() => {
    if (!active || !exercise) return;
    const p = prefillSet(exercise, active.logged, active.lastWorkout[exercise.slug]);
    setWeight(p.weightKg);
    setReps(p.reps);
    setRpe([]);
    // Only when the position changes, not on every keystroke of the steppers.
  }, [key]);

  // Warm-up suggestions: only before the first working set of the workout's first barbell compound lift.
  const compound = active ? firstBarbellCompound(active.planned.map((p) => p.slug)) : null;
  const warmups = useMemo(
    () => (active && exercise && pos && exercise.slug === compound && !active.logged.some((l) => l.slug === exercise.slug) ? warmupSets(weight, plateCfg) : []),
    [active, exercise, pos, compound, weight, plateCfg],
  );

  // Rest timer: ends `restSeconds` after the last logged set.
  const [now, setNow] = useState(Date.now());
  const [restSkipped, setRestSkipped] = useState(false);
  const lastSet = active?.logged.filter((l) => !l.warmup).at(-1);
  const lastPlanned = lastSet && active ? active.planned.find((p) => p.slug === lastSet.slug) : undefined;
  const restEndsAt = lastSet && lastPlanned ? Date.parse(lastSet.loggedAt) + lastPlanned.restSeconds * 1000 : 0;
  const restLeft = Math.max(0, Math.ceil((restEndsAt - now) / 1000));
  useEffect(() => {
    setRestSkipped(false);
  }, [lastSet?.id]);
  useEffect(() => {
    if (restLeft <= 0) return;
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, [restLeft > 0, lastSet?.id]);
  const resting = !!lastSet && restLeft > 0 && !restSkipped && !!pos;

  if (!hydrated) return null;
  if (!active || active.finishedAt) return <Redirect href="/" />;

  const onFinish = () => {
    const done = finish();
    if (done) trackEvent('workout_logged', { sets: done.sets, minutes: done.minutes });
    router.replace('/workout-summary');
  };

  const logWork = (set: { slug: string; weightKg: number; reps: number; rpe?: number }) => {
    if (!pos || !exercise) return;
    const done = [...active.logged.filter((l) => l.slug === set.slug && !l.warmup), set];
    setJustLogged({ ...set, next: pos.set + 2, record: isRecordSet(done, active.previousBest[set.slug]) });
    logSet(set);
  };
  // After the last set of an exercise the screen is already on the next one: the coach still talks about the finished one.
  const finished = justLogged && exercise && justLogged.slug !== exercise.slug ? active.planned.find((p) => p.slug === justLogged.slug) : undefined;
  const about = finished ?? exercise;
  const reaction =
    about && pos
      ? coachReaction({
          target: about,
          set: justLogged && justLogged.slug === about.slug ? justLogged.next : pos.set + 1,
          last: active.lastWorkout[about.slug],
          kg: weight,
          reps,
          logged: justLogged && justLogged.slug === about.slug ? justLogged : null,
          record: justLogged?.record,
          say: en.coach.reactions[coach.style],
        })
      : null;
  const exerciseNo = exercise ? active.planned.findIndex((p) => p.slug === exercise.slug) : active.planned.length - 1;

  // The planned sets of the exercise in progress (one row each), with the current one outlined and logged ones lime.
  const plannedRows = exercise
    ? Array.from({ length: exercise.sets }, (_, i) => {
        const logged = active.logged.find((l) => l.slug === exercise.slug && !l.warmup && l.setIndex === i);
        const current = !!pos && pos.exercise === exerciseNo && pos.set === i && !logged;
        const last = active.lastWorkout[exercise.slug];
        return {
          key: `${exercise.slug}:${i}`,
          badge: String(i + 1),
          state: logged ? ('done' as const) : current ? ('current' as const) : ('upcoming' as const),
          main: logged ? `${logged.weightKg > 0 ? `${logged.weightKg} kg × ` : ''}${logged.reps}${logged.weightKg > 0 ? '' : ' reps'}` : current ? `${weight > 0 ? `${weight} kg × ` : ''}${reps}${weight > 0 ? '' : ' reps'}` : 'Up next',
          meta: last ? `${t.lastTime(last.weightKg, last.reps)}` : undefined,
        };
      })
    : [];

  return (
    <Screen variant={wide ? 'dashboard' : 'reading'}>
        <PageTour page="workout" />
        <View style={{ gap: 6 }}>
          <Text variant="small" tone="muted">{t.progress(active.dayName, exerciseNo + 1, active.planned.length)}</Text>
          <View aria-hidden style={{ flexDirection: 'row', gap: 5 }}>
            {active.planned.map((p, i) => (
              <View key={p.slug} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < exerciseNo || !exercise ? colors.lime : i === exerciseNo ? colors.violet : colors.track }} />
            ))}
          </View>
        </View>

        {/* On wide screens: the set and rest-timer panel on the left, the logged sets on the right. */}
        <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: spacing.xl }}>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: spacing.md }}>
        {exercise && pos ? (
          <>
            {/* "Exercise info" opens on top of the workout: the set in progress and the rest timer stay as they are. */}
            {reaction ? <CoachCard kind={coach.kind} slug={exercise.slug} name={exercise.name} mood={reaction.mood} line={reaction.line} onInfo={() => router.push({ pathname: '/exercise/[slug]', params: { slug: exercise.slug } })} /> : null}

            <Text variant="bodyStrong" accessibilityLiveRegion="polite">
              {setLine(pos.set + 1, exercise.sets, weight, reps)}
              {resting ? ` · ${t.rest(formatRest(restLeft))}` : ''}
            </Text>

            {plannedRows.length > 0 ? (
              <View style={{ gap: 8 }}>
                {plannedRows.map((r) => (
                  <SetRow key={r.key} badge={r.badge} exercise={exercise.name} main={r.main} meta={r.meta} state={r.state} />
                ))}
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <NumStepper label={t.weight} unit="kg" value={weight} step={2.5} onChange={(v) => { setJustLogged(null); setWeight(v); }} />
              <NumStepper label={t.reps} unit="reps" value={reps} step={1} min={1} max={100} onChange={(v) => { setJustLogged(null); setReps(v); }} />
            </View>

            {resting && lastPlanned ? <RestRing left={restLeft} total={lastPlanned.restSeconds} /> : null}

            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                {weight > 0 ? <Button label={t.plates.open(toUnit(weight, plateCfg.unit), plateCfg.unit)} variant="ghost" size="small" onPress={() => setPlatesOpen(true)} /> : null}
              </View>
              <Card style={{ gap: spacing.xs, padding: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text variant="small" tone="muted">{t.effort}</Text>
                  {resting ? <Button label={t.skipRest} variant="ghost" size="small" onPress={() => setRestSkipped(true)} /> : null}
                </View>
                <ChipGroup options={RPE_OPTIONS} value={rpe} onChange={setRpe} />
              </Card>
            </View>

            {warmups.length > 0 && !warmupSkipped ? (
              <Card style={{ gap: spacing.sm }}>
                <Text variant="heading">{t.warmup.title}</Text>
                <Text tone="muted">{t.warmup.body}</Text>
                {warmups.map((w, i) => (
                  <Text key={i}>{t.warmup.set(w.weight, plateCfg.unit, w.reps, i === 0 && w.weight === plateCfg.bar)}</Text>
                ))}
                <Button
                  label={t.warmup.log}
                  variant="secondary"
                  onPress={() => {
                    logSet(warmups.map((w) => ({ slug: exercise.slug, weightKg: w.weightKg, reps: w.reps, warmup: true })));
                    setWarmupSkipped(true);
                  }}
                />
                <Button label={t.warmup.skip} variant="ghost" onPress={() => setWarmupSkipped(true)} />
              </Card>
            ) : null}

            <Button
              label={t.logSetLine(pos.set + 1, weight, reps)}
              disabled={!canLogSet(weight, exercise.bodyweight)}
              style={{ height: 60, borderRadius: 20, boxShadow: `0px 6px 0px 0px ${colors.limeShadow}` }}
              onPress={() => logWork({ slug: exercise.slug, weightKg: weight, reps, rpe: rpe[0] ? Number(rpe[0]) : undefined })}
            />
            {!canLogSet(weight, exercise.bodyweight) ? <Text variant="small" tone="muted">{t.setWeightHint}</Text> : null}
          </>
        ) : (
          <View style={{ gap: spacing.lg }}>
            <Text variant="display">{t.allDone}</Text>
            <Button label={t.finish} style={{ height: 60, borderRadius: 20, boxShadow: `0px 6px 0px 0px ${colors.limeShadow}` }} onPress={onFinish} />
          </View>
        )}
        </View>

        {active.logged.length > 0 ? (
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
          <Card style={{ gap: spacing.sm }}>
            <Text variant="heading">{t.loggedTitle}</Text>
            {active.logged.map((s) => (
              <SetRow
                key={s.id}
                badge={s.warmup ? 'W' : String(s.setIndex + 1)}
                exercise={`${s.warmup ? `${t.warmup.label} · ` : ''}${active.planned.find((p) => p.slug === s.slug)?.name ?? s.slug}`}
                main={`${s.weightKg > 0 ? `${s.weightKg} kg × ` : ''}${s.reps}`}
                effort={s.rpe ? `RPE ${s.rpe}` : undefined}
                warmup={s.warmup}
              />
            ))}
            <Button label={t.undo} variant="ghost" onPress={() => { setJustLogged(null); undoLast(); }} />
          </Card>
          </View>
        ) : null}
        </View>

        {exercise ? <Button label={t.finish} variant="ghost" onPress={onFinish} /> : null}

        <BottomSheet visible={platesOpen} onClose={() => setPlatesOpen(false)} title={t.plates.title}>
          <PlatesBody weightKg={weight} />
        </BottomSheet>
    </Screen>
  );
}

/** The plates for the weight in the stepper, in the person's unit. */
function PlatesBody({ weightKg }: { weightKg: number }) {
  const { config } = usePlateConfig();
  const { spacing } = useTheme();
  const t = en.workout.plates;
  const w = toUnit(weightKg, config.unit);
  const r = platesPerSide(w, config);
  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="bodyStrong">{t.total(w, config.unit)}</Text>
      <Text tone="muted">{t.barLine(config.bar, config.unit)}</Text>
      {r.ok ? (
        r.barOnly ? (
          <Text>{t.barOnly}</Text>
        ) : (
          r.perSide.map((s) => <Text key={s.plate} variant="heading">{t.side(s.count, s.plate, config.unit)}</Text>)
        )
      ) : r.reason === 'below_bar' ? (
        <Text tone="danger" accessibilityRole="alert">{t.below(config.bar, config.unit)}</Text>
      ) : r.reason === 'not_loadable' ? (
        <Text tone="danger" accessibilityRole="alert">{t.noMatch(r.nearest.lower, r.nearest.higher, config.unit)}</Text>
      ) : (
        <Text tone="muted">{t.invalid}</Text>
      )}
      <Text variant="small" tone="muted">{t.settingsHint}</Text>
    </View>
  );
}
