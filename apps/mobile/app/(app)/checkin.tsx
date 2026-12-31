import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CHECKIN_LIMITS, weekStartKey } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { lastWeight, notifyCheckinChanged, sendCheckin, workoutsThisWeek } from '../../src/checkin/api';
import { ScaleTiles } from '../../src/checkin/ScaleTiles';
import { checkinSummary, scaleValue } from '../../src/checkin/summary';
import { en } from '../../src/copy/en';
import { FadeSlideIn, staggerDelay, useReducedMotion } from '../../src/motion';
import { useTheme } from '../../src/theme';
import { Button, Card, Icon, PageHeader, Screen, Stepper, Text, TextField } from '../../src/ui';
import { fonts, solidShadow } from '../../src/theme';

const t = en.home.checkin;
const toNumber = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));

/** One section of the check-in: a title, one line saying what to answer, then the control. They arrive one after another. */
function Section({ index, title, hint, children, error }: { index: number; title: string; hint: string; children: React.ReactNode; error?: string }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return (
    <FadeSlideIn direction="up" delay={staggerDelay(index, reduced)}>
      <Card style={{ gap: 10, padding: 14, borderRadius: 22, ...solidShadow(colors.cardShadow, 4) }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">{title}</Text>
          <Text variant="small" tone="muted">{hint}</Text>
        </View>
        {children}
        {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      </Card>
    </FadeSlideIn>
  );
}

/** Weekly check-in: under 30 seconds. Weight and workouts start from what the app already knows; a summary closes it. */
export default function CheckinScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const reduced = useReducedMotion();
  const params = useLocalSearchParams<{ planned?: string }>();
  const planned = Math.max(0, Math.min(14, Number(params.planned) || 0));
  const week = useMemo(() => weekStartKey(new Date()), []);
  const [weight, setWeight] = useState('');
  const [weightSkipped, setWeightSkipped] = useState(false);
  const [energy, setEnergy] = useState<number | null>(null);
  const [sleep, setSleep] = useState<number | null>(null);
  const [done, setDone] = useState(0);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'weight' | 'energy' | 'sleep', string>>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<ReturnType<typeof checkinSummary> | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void Promise.all([lastWeight(user.id), workoutsThisWeek(user.id, week)]).then(([kg, n]) => {
      if (!active) return;
      setWeight((cur) => cur || (kg === null ? '' : String(kg)));
      setDone((cur) => cur || Math.max(0, Math.min(CHECKIN_LIMITS.workouts.max, n)));
    });
    return () => {
      active = false;
    };
  }, [user, week]);

  const save = async () => {
    const kg = toNumber(weight);
    const sendsWeight = !weightSkipped && weight.trim() !== '';
    const next: typeof errors = {};
    if (sendsWeight && !(kg > CHECKIN_LIMITS.weightKg.min && kg < CHECKIN_LIMITS.weightKg.max)) next.weight = t.errors.weight;
    if (energy === null) next.energy = t.errors.energy;
    if (sleep === null) next.sleep = t.errors.sleep;
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    setFailed(false);
    const ok = await sendCheckin({
      weekStart: week,
      weightKg: sendsWeight ? kg : undefined,
      energy: scaleValue(energy)!,
      sleep: scaleValue(sleep)!,
      workoutsDone: done,
      workoutsPlanned: planned,
      note: note.trim() || undefined,
    });
    setBusy(false);
    if (!ok) return setFailed(true);
    notifyCheckinChanged();
    // No toast: the summary below is the confirmation (a toast would sit on top of its Done button on a tablet).
    setSaved(
      checkinSummary({
        weightKg: sendsWeight ? kg : null,
        energy: t.energyLevels[energy!]!,
        sleep: t.sleepLevels[sleep!]!,
        workoutsDone: done,
        workoutsPlanned: planned,
        note,
        labels: { weight: t.summaryWeight, energy: t.energy, sleep: t.sleep, workouts: t.summaryWorkouts, note: t.noteTitle },
      }),
    );
  };

  if (saved) {
    return (
      <Screen footer={<Button label={t.done} onPress={() => router.back()} />}>
        <FadeSlideIn direction="forward">
          <View testID="checkin-summary" style={{ gap: spacing.lg }}>
            <View style={{ alignItems: 'center', gap: spacing.sm }}>
              <Icon name="checkmark-circle" size={56} tone="accent" />
              <Text variant="display" style={{ textAlign: 'center' }}>{t.doneTitle}</Text>
              <Text tone="muted" style={{ textAlign: 'center' }}>{t.doneBody}</Text>
            </View>
            <Card style={{ gap: spacing.sm }}>
              {saved.map((r) => (
                <View key={r.key} style={{ gap: 2 }}>
                  <Text variant="bodyStrong">{r.label}</Text>
                  {r.value ? <Text tone="muted">{r.value}</Text> : null}
                </View>
              ))}
            </Card>
          </View>
        </FadeSlideIn>
      </Screen>
    );
  }

  return (
    <Screen keyboardTaps footer={<Button label={t.save} loading={busy} onPress={() => void save()} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PageHeader title={t.title} />
        </View>
        <Text variant="small" style={{ color: colors.violetText, backgroundColor: colors.violetTint, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, fontFamily: fonts.title, fontSize: 13, overflow: 'hidden' }}>30 s</Text>
      </View>

      <FadeSlideIn direction="up" delay={staggerDelay(0, reduced)}>
        <Card style={{ gap: 10, padding: 14, borderRadius: 22, ...solidShadow(colors.cardShadow, 5) }}>
          <Text variant="heading">{t.weightTitle}</Text>
          {weightSkipped ? (
            <Text tone="muted">{t.weightSkipped}</Text>
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Lower weight by 0.1 kg"
                  onPress={() => {
                    const base = weight.trim() === '' ? 70 : toNumber(weight);
                    const next = Number.isNaN(base) ? 70 : Math.round((base - 0.1) * 10) / 10;
                    setWeight(next.toFixed(1));
                  }}
                  style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetTint, ...solidShadow(colors.violetShadow, 4) }}
                >
                  <Text style={{ fontFamily: fonts.title, fontSize: 26, color: colors.violetText }}>−</Text>
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4, minWidth: 120 }}>
                  <Text style={{ fontFamily: fonts.title, fontSize: 40, color: colors.ink, textAlign: 'center' }}>
                    {weight.trim() === '' ? '—' : weight}
                  </Text>
                  {weight.trim() === '' ? null : <Text variant="small" tone="muted">kg</Text>}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Raise weight by 0.1 kg"
                  onPress={() => {
                    const base = weight.trim() === '' ? 70 : toNumber(weight);
                    const next = Number.isNaN(base) ? 70 : Math.round((base + 0.1) * 10) / 10;
                    setWeight(next.toFixed(1));
                  }}
                  style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetTint, ...solidShadow(colors.violetShadow, 4) }}
                >
                  <Text style={{ fontFamily: fonts.title, fontSize: 26, color: colors.violetText }}>+</Text>
                </Pressable>
              </View>
              <TextField value={weight} onChangeText={setWeight} keyboardType="decimal-pad" accessibilityLabel={t.weight} style={{ minHeight: 48 }} />
            </>
          )}
          {errors.weight ? <Text tone="danger" accessibilityRole="alert">{errors.weight}</Text> : null}
          <Button label={weightSkipped ? t.weightTitle : t.weightSkip} variant="ghost" onPress={() => setWeightSkipped((s) => !s)} />
        </Card>
      </FadeSlideIn>

      <Section index={1} title={t.energyTitle} hint={t.energyHint} error={errors.energy}>
        <ScaleTiles levels={t.energyLevels} value={energy} onChange={setEnergy} />
      </Section>

      <Section index={2} title={t.sleepTitle} hint={t.sleepHint} error={errors.sleep}>
        <ScaleTiles levels={t.sleepLevels} value={sleep} onChange={setSleep} />
      </Section>

      <Section index={3} title={t.workoutsTitle} hint={t.workoutsHint}>
        <Stepper wheel label={t.workoutsLabel} value={done} step={1} min={CHECKIN_LIMITS.workouts.min} max={CHECKIN_LIMITS.workouts.max} format={(v) => t.workoutsOf(v, planned)} onChange={setDone} />
      </Section>

      <Section index={4} title={t.noteTitle} hint={t.noteHint}>
        <TextField multiline maxLength={CHECKIN_LIMITS.note} value={note} placeholder={t.notePlaceholder} accessibilityLabel={t.note} onChangeText={setNote} />
      </Section>
      {failed ? <Text tone="danger" accessibilityRole="alert">{t.error}</Text> : null}
    </Screen>
  );
}
