import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { buildToday } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { lastWeight } from '../../src/checkin/api';
import { useCoach } from '../../src/coach/useCoach';
import { en } from '../../src/copy/en';
import { PlanDataProvider, usePlanData } from '../../src/home/usePlanData';
import { useChunkyPress, useFeedback } from '../../src/motion';
import { startInput } from '../../src/nav/todayWorkout';
import { logWeight } from '../../src/progress/api';
import { addWater, deleteWater, fetchWaterToday, removeTodaysWeight, todaysWeight } from '../../src/quicklog/api';
import { GLASS_ML, litres, waterLeft, weightChange } from '../../src/quicklog/logic';
import { mealCount } from '../../src/quicklog/mealLogged';
import { DEPTH, solidShadow, useTheme } from '../../src/theme';
import { Button, Icon, type IconName, Mascot, type MascotMood, Screen, Stepper, Text, useToast } from '../../src/ui';
import { useWorkout } from '../../src/workout/WorkoutProvider';

const t = en.quickLog;
/** How long the coach keeps the face a log gave it (ms). */
const REACTION_MS = 1600;

export default function QuickLogRoute() {
  return (
    <PlanDataProvider>
      <QuickLog />
    </PlanDataProvider>
  );
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

function QuickLog() {
  const { user } = useAuth();
  const { colors, scheme, radius, spacing } = useTheme();
  const toast = useToast();
  const coach = useCoach();
  const { state } = usePlanData();
  const { active, start } = useWorkout();
  const feedback = useFeedback();
  const now = useMemo(() => new Date(), []);
  const [water, setWater] = useState<number | null>(null);
  const [weight, setWeight] = useState<number | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  const [say, setSay] = useState<{ title: string; detail: string }>({ title: t.hello, detail: t.helloDetail });
  const [mood, setMood] = useState<MascotMood>('happy');
  const [saving, setSaving] = useState(false);
  const tip = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const react = useCallback((next: MascotMood, title: string, detail: string) => {
    clearTimeout(timer.current);
    setMood(next);
    setSay({ title, detail });
    timer.current = setTimeout(() => setMood('happy'), REACTION_MS);
  }, []);

  useEffect(() => {
    if (!user) return;
    let live = true;
    void fetchWaterToday().then((ml) => live && setWater(ml), () => {});
    void lastWeight(user.id).then((kg) => live && setWeight(kg), () => {});
    return () => {
      live = false;
    };
  }, [user]);

  // Back from a food screen with something logged: the coach noticed.
  const seenMeals = useRef(mealCount());
  useFocusEffect(
    useCallback(() => {
      if (mealCount() > seenMeals.current) react('cheer', t.mealReaction, t.mealReactionDetail);
      seenMeals.current = mealCount();
    }, [react]),
  );

  const workout = useMemo(() => {
    if (state.status !== 'ready') return null;
    const d = state.data;
    return buildToday({ workoutResult: d.workoutResult, nutritionResult: d.nutritionResult, preferredDays: d.preferredDays, workoutSchedule: d.workoutSchedule, date: now, exerciseNames: d.exerciseNames, exerciseBodyweight: d.exerciseBodyweight, recipes: d.recipes }).workout;
  }, [state, now]);
  const planned = workout?.kind === 'workout' ? workout : null;
  const open = Boolean(active && !active.finishedAt);

  const startWorkout = async () => {
    if (!open && planned) await start(startInput(planned));
    router.replace(open || planned ? '/workout' : '/plan');
  };

  const drink = async () => {
    const before = water ?? 0;
    setWater(before + GLASS_ML);
    const id = await addWater(GLASS_ML);
    if (!id) {
      setWater(before);
      return toast.show(t.saveError, 'error');
    }
    const total = before + GLASS_ML;
    const left = waterLeft(total);
    feedback('success');
    react('cheer', left === 0 ? t.waterGoalHit : t.waterReaction, t.waterToday(litres(total)));
    toast.show(t.waterToast, 'offline', {
      icon: 'water',
      detail: left === 0 ? t.waterDone : t.waterLeft(left),
      action: {
        label: t.undo,
        onPress: () => void deleteWater(id).then((ok) => ok && setWater((w) => Math.max(0, (w ?? GLASS_ML) - GLASS_ML))),
      },
    });
  };

  const saveWeight = async () => {
    if (draft === null || !user) return;
    setSaving(true);
    const earlier = await todaysWeight(user.id);
    const ok = await logWeight(user.id, draft);
    setSaving(false);
    if (!ok) return toast.show(t.saveError, 'error');
    const before = weight;
    const change = weightChange(draft, before);
    setWeight(draft);
    setDraft(null);
    react('happy', t.weightReaction(draft), change === null ? t.weightFirst : t.weightChange(change));
    toast.show(t.weightToast(draft), 'coach', {
      mascot: coach.kind,
      detail: change === null ? t.weightFirst : t.weightChange(change),
      action: {
        label: t.undo,
        onPress: () => void (earlier === null ? removeTodaysWeight(user.id) : logWeight(user.id, earlier)).then((done) => done && setWeight(before)),
      },
    });
  };

  const poke = () => {
    const tips = [t.tips.meal, water !== null && waterLeft(water) > 0 ? t.tips.water(litres(waterLeft(water))) : t.tips.rest, planned ? t.tips.workout(planned.dayName) : t.tips.rest];
    const next = tips[tip.current % tips.length];
    tip.current += 1;
    feedback('choice');
    react('cheer', next.title, next.detail);
  };

  const workoutTitle = open ? t.resume : planned ? t.startNamed(planned.dayName) : t.noWorkout;
  const workoutSub = open ? t.resumeSub : planned ? t.startSub(planned.minutes) : t.noWorkoutSub;

  return (
    <Screen variant="reading">
      <View style={{ backgroundColor: colors.violetDeep, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
          <Text variant="title1" accessibilityRole="header" aria-level={1} style={{ color: colors.onViolet }}>{t.title}</Text>
          <Text variant="footnote" style={{ color: colors.onViolet }}>{now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View accessibilityLiveRegion="polite" testID="quick-log-bubble" style={{ flex: 1, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.card }}>
            <Text variant="bodyStrong">{say.title}</Text>
            <Text variant="footnote" tone="muted">{say.detail}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t.talk(en.coach.mascots[coach.kind].name)} onPress={poke}>
            <Mascot kind={coach.kind} mood={mood} size={128} dark decorative />
          </Pressable>
        </View>
      </View>

      <Tile wide icon="play" title={workoutTitle} subtitle={workoutSub} fill={colors.lime} shadow={colors.limeShadow} ink={colors.onAccent} onPress={() => void startWorkout()} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        <Tile icon="water" title={t.water} subtitle={water === null ? en.common.loading : t.waterOf(litres(water))} iconFill={colors.skyTint} iconInk={scheme === 'dark' ? colors.info : colors.skyStrong} onPress={() => void drink()} />
        <Tile icon="scan" title={t.scan} subtitle={t.scanSub} iconFill={colors.tealTint} iconInk={colors.success} onPress={() => router.push('/scan-photo')} />
        <Tile icon="scale-outline" title={t.weigh} subtitle={weight === null ? t.weighFirst : t.weighLast(weight)} iconFill={colors.violetTint} iconInk={colors.violetText} onPress={() => setDraft((d) => (d === null ? (weight ?? 70) : null))} />
        <Tile icon="restaurant-outline" title={t.meal} subtitle={t.mealSub} iconFill={colors.coralTint} iconInk={colors.missed.title} onPress={() => router.push('/food')} />
      </View>
      {draft !== null ? (
        <View style={{ gap: spacing.md }}>
          <Stepper wheel label={t.weightLabel} value={draft} step={0.1} min={30} max={300} format={(v) => `${v} kg`} onChange={setDraft} />
          <Button label={t.saveWeight} variant="secondary" loading={saving} onPress={() => void saveWeight()} />
        </View>
      ) : null}
      <Button label={t.close} variant="secondary" onPress={close} />
    </Screen>
  );
}

interface TileProps {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
  wide?: boolean;
  fill?: string;
  shadow?: string;
  ink?: string;
  iconFill?: string;
  iconInk?: string;
}

function Tile({ icon, title, subtitle, onPress, wide = false, fill, shadow, ink, iconFill, iconInk }: TileProps) {
  const { colors, radius, spacing } = useTheme();
  const press = useChunkyPress(DEPTH.card);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${subtitle}`} onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut} style={wide ? undefined : { flexBasis: '45%', flexGrow: 1 }}>
      <Animated.View style={{ minHeight: wide ? 76 : 120, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'flex-start', justifyContent: wide ? 'flex-start' : 'space-between', gap: spacing.md, padding: spacing.lg, marginBottom: DEPTH.card, borderRadius: radius.lg, backgroundColor: fill ?? colors.card, transform: [{ translateY: press.translateY }], ...solidShadow(shadow ?? colors.cardShadow, press.shadow) }}>
        <View style={{ width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: iconFill ?? colors.onAccent }}>
          <Icon name={icon} size={22} color={iconInk ?? colors.lime} />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text variant="bodyStrong" style={{ color: ink ?? colors.ink }}>{title}</Text>
          <Text variant="footnote" style={{ color: ink ?? colors.muted }}>{subtitle}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
