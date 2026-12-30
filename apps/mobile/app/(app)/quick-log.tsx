import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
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
import { CONTENT_MAX_WIDTH, DEPTH, fonts, quickLogArt, solidShadow, useBreakpoint, useTheme } from '../../src/theme';
import { Icon, type IconName, Mascot, type MascotMood, Stepper, Text, useToast } from '../../src/ui';
import { useWorkout } from '../../src/workout/WorkoutProvider';

const t = en.quickLog;
/** How long the coach keeps the face a log gave it (ms). */
const REACTION_MS = 1600;
/** The date pill's format: "Wed 30 Dec". */
const DATE: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };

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
  const { colors, scheme } = useTheme();
  const bp = useBreakpoint();
  const insets = useSafeAreaInsets();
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
  // The backdrop is `head`; the date pill and the bubble's drop are the deeper violet.
  const violet = colors.violetDeep;
  // On a phone the header sits 16 px under the status bar; on the web there is no inset, so it keeps the mockup's 58 px.
  const headerTop = insets.top === 0 ? 54 : 16;

  // One column, the same width as a wide screen keeps for a reading screen.
  const column = { width: '100%', maxWidth: CONTENT_MAX_WIDTH.reading } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.head }}>
      {/* The violet backdrop fills the upper screen behind everything: the header sits on it and the sheet's rounded top lets it show. */}
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {/* On a wide window the backdrop stays inside the column, the way the Today header does. */}
        <View style={[column, { flex: 1, alignSelf: 'center' }]}>
          <View style={{ flex: 1, backgroundColor: colors.head }}>
            {/* Decorative shapes behind the header: circles, a tilted dumbbell, a drop and confetti (fixed art colours). */}
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }}>
              <Svg width="100%" height={420} viewBox="0 0 390 420" preserveAspectRatio="xMinYMin slice" aria-hidden>
                <Circle cx={-10} cy={130} r={130} fill={colors.headCircle} />
                <Circle cx={360} cy={40} r={90} fill={violet} />
                <G transform="rotate(-18 60 250)">
                  <Rect x={40} y={244} width={40} height={8} rx={4} fill={quickLogArt.lime} />
                  <Rect x={34} y={236} width={10} height={24} rx={4} fill={quickLogArt.lime} />
                  <Rect x={76} y={236} width={10} height={24} rx={4} fill={quickLogArt.lime} />
                </G>
                <Path d="M330 170s10 11 10 17a10 10 0 0 1-20 0c0-6 10-17 10-17z" fill={quickLogArt.sky} />
                <Circle cx={300} cy={120} r={5} fill={quickLogArt.amber} />
                <Circle cx={150} cy={70} r={4} fill={quickLogArt.coral} />
                <Circle cx={250} cy={300} r={4} fill={quickLogArt.lime} />
              </Svg>
            </View>

            <View style={[{ flex: 1, ...column, alignSelf: 'center' }, bp === 'compact' ? null : { borderRadius: 32, overflow: 'hidden' }]}>
              <View style={{ paddingHorizontal: 24, paddingTop: headerTop, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                <Text accessibilityRole="header" aria-level={1} style={{ color: colors.onViolet, fontFamily: fonts.title, fontSize: 30, lineHeight: 36, fontWeight: '900' }}>
                  {t.title}
                </Text>
                <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: violet }}>
                  <Text style={{ color: colors.onViolet, fontFamily: fonts.title, fontSize: 13, lineHeight: 18, fontWeight: '900' }}>{now.toLocaleDateString('en-GB', DATE)}</Text>
                </View>
              </View>

              <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                {/* The coach and its speech bubble float just above the sheet's rounded top edge. */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginBottom: 4, zIndex: 1 }}>
                  <View
                    accessibilityLiveRegion="polite"
                    testID="quick-log-bubble"
                    style={{ flex: 1, maxWidth: 196, alignSelf: 'flex-end', marginBottom: 34, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 22, borderBottomRightRadius: 6, backgroundColor: colors.card, ...solidShadow(violet, DEPTH.card) }}
                  >
                    <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 18, lineHeight: 23, fontWeight: '900' }}>{say.title}</Text>
                    <Text style={{ color: colors.muted, fontFamily: fonts.label, fontSize: 13, lineHeight: 18, fontWeight: '800', marginTop: 3 }}>{say.detail}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={t.talk(en.coach.mascots[coach.kind].name)} onPress={poke} style={{ marginRight: 2 }}>
                    <Mascot kind={coach.kind} mood={mood} size={160} dark decorative />
                  </Pressable>
                </View>

                {/* The bottom sheet: rounded top, a handle, then the tiles. */}
                <View style={{ backgroundColor: colors.page, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 34, gap: 14 }}>
                  <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.violetShadow }} />
                  <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12 }} showsVerticalScrollIndicator={false}>
                    <Tile wide icon="play" title={workoutTitle} subtitle={workoutSub} fill={colors.lime} shadow={colors.limeShadow} ink={colors.ink} badge={colors.ink} badgeInk={colors.lime} subtitleInk={colors.onLimeSub} onPress={() => void startWorkout()} />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                      <Tile
                        icon="water"
                        title={t.water}
                        subtitle={water === null ? en.common.loading : t.waterOf(litres(water))}
                        shadow={colors.skyShadow}
                        iconFill={colors.skyTint}
                        iconInk={scheme === 'dark' ? colors.info : colors.sky}
                        subtitleInk={colors.skyStrong}
                        onPress={() => void drink()}
                      />
                      <Tile icon="scan" title={t.scan} subtitle={t.scanSub} shadow={colors.tealTileShadow} iconFill={colors.tealTint} iconInk={colors.success} subtitleInk={colors.success} onPress={() => router.push('/scan-photo')} />
                      <Tile icon="scale-outline" title={t.weigh} subtitle={weight === null ? t.weighFirst : t.weighLast(weight)} shadow={colors.violetShadow} iconFill={colors.violetTint} iconInk={colors.violetText} subtitleInk={colors.violetText} onPress={() => setDraft((d) => (d === null ? (weight ?? 70) : null))} />
                      <Tile icon="restaurant-outline" title={t.meal} subtitle={t.mealSub} shadow={colors.coralTileShadow} iconFill={colors.coralTint} iconInk={colors.coral} subtitleInk={colors.coralStrong} onPress={() => router.push('/food')} />
                    </View>
                    {draft !== null ? (
                      <View style={{ gap: 12 }}>
                        <Stepper wheel label={t.weightLabel} value={draft} step={0.1} min={30} max={300} format={(v) => `${v} kg`} onChange={setDraft} />
                        <CloseButton label={t.saveWeight} busy={saving} onPress={() => void saveWeight()} />
                      </View>
                    ) : null}
                    <CloseButton label={t.close} onPress={close} />
                  </ScrollView>
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

/** The plain close button: white, a thin edge and a solid drop. The weight save keeps the same shape. */
function CloseButton({ label, busy = false, onPress }: { label: string; busy?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const press = useChunkyPress(DEPTH.button);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy }} disabled={busy} onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut}>
      <Animated.View
        style={{
          minHeight: 52,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 18,
          borderWidth: 2,
          borderColor: colors.divider,
          backgroundColor: colors.card,
          marginBottom: DEPTH.button,
          opacity: busy ? 0.5 : 1,
          transform: [{ translateY: press.translateY }],
          ...solidShadow(colors.divider, press.shadow),
        }}
      >
        <Text style={{ color: colors.ink, fontFamily: fonts.title, fontSize: 16, lineHeight: 21, fontWeight: '900' }}>{label}</Text>
      </Animated.View>
    </Pressable>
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
  /** The subtitle's own colour: each tile names itself in its icon's hue. */
  subtitleInk?: string;
  /** The icon square: a dark one with the icon in the tile's colour (the lime banner). */
  badge?: string;
  badgeInk?: string;
}

function Tile({ icon, title, subtitle, onPress, wide = false, fill, shadow, ink, iconFill, iconInk, subtitleInk, badge, badgeInk }: TileProps) {
  const { colors } = useTheme();
  const press = useChunkyPress(DEPTH.card);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={wide ? undefined : { flexBasis: '40%', flexGrow: 1, marginBottom: DEPTH.card }}
    >
      <Animated.View
        style={{
          height: wide ? undefined : 120,
          minHeight: wide ? 76 : undefined,
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'center' : 'flex-start',
          justifyContent: wide ? 'flex-start' : 'space-between',
          gap: wide ? 14 : 12,
          padding: 14,
          marginBottom: wide ? DEPTH.card : 0,
          borderRadius: 24,
          backgroundColor: fill ?? colors.card,
          transform: [{ translateY: press.translateY }],
          ...solidShadow(shadow ?? colors.cardShadow, press.shadow),
        }}
      >
        <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: badge ?? iconFill ?? colors.violetTint }}>
          <Icon name={icon} size={22} color={badgeInk ?? iconInk ?? colors.violetText} />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: ink ?? colors.ink, fontFamily: fonts.title, fontSize: wide ? 18 : 16, lineHeight: wide ? 23 : 21, fontWeight: '900' }}>{title}</Text>
          <Text style={{ color: subtitleInk ?? colors.muted, fontFamily: fonts.label, fontSize: 13, lineHeight: 18, fontWeight: '800' }}>{subtitle}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
