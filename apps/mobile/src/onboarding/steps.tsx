import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';
import {
  ACTIVITY_LEVELS, ALLERGENS, BUDGETS, COOKING_MINUTES, CONTRAINDICATIONS, CUT_PACES, DIETS, DISLIKE_OPTIONS,
  EXERCISE_LEVELS, FREE_TEXT_MAX, GOALS, MEALS_PER_DAY, Limits, SESSION_MINUTES, SEXES, UNIT_SYSTEMS, WEEKDAYS,
  type PartialAnswers, type StepId, cmToFtIn, cmToIn, exerciseCount, inToCm, kgToLb, lbToKg, parseCoachStyle,
} from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { CoachPicker } from '../coach/CoachPicker';
import { en } from '../copy/en';
import { useFeedback } from '../motion';
import { fonts, solidShadow, useBreakpoint, useTheme } from '../theme';
import { BottomSheet, Button, Card, ChipGroup, Chip, ChoiceCardGroup, Icon, Mascot, Slider, WheelField, Text, TextField, type IconName } from '../ui';
import { BodyPreview } from './BodyPreview';
import { Field } from './FieldErrors';
import { HOME_ITEMS, PLACES, type Place, placeAnswers, placeOf } from './place';

const c = en.onboarding.steps;
type Opt<T extends string | number> = { value: T; label: string };
const opts = <T extends string>(values: readonly T[], labels: Record<T, string>): Opt<T>[] => values.map((v) => ({ value: v, label: labels[v] }));
const GOAL_ICONS: Record<(typeof GOALS)[number], IconName> = { cut: 'flame', bulk: 'barbell', recomp: 'sync' };
const LEVEL_ICONS: Record<(typeof EXERCISE_LEVELS)[number], IconName> = { beginner: 'leaf', intermediate: 'trending-up', advanced: 'rocket' };
const ACTIVITY_ICONS: Record<(typeof ACTIVITY_LEVELS)[number], IconName> = { sedentary: 'bed', light: 'walk', moderate: 'bicycle', active: 'fitness', very_active: 'flash' };
const round1 = (n: number) => Math.round(n * 10) / 10;

export interface StepProps {
  answers: PartialAnswers;
  update: (patch: PartialAnswers) => void;
  /** Called by the welcome and consents screens, which have their own button. */
  onContinue: () => void;
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {title ? <Text variant="bodyStrong">{title}</Text> : null}
      {children}
    </View>
  );
}

/** Sliders need a value from the start: set defaults once so "Continue" works without touching them. */
function useDefaults(patch: PartialAnswers, missing: boolean, update: StepProps['update']) {
  useEffect(() => {
    if (missing) update(patch);
  }, [missing]);
}

const WELCOME_W = 390;
const WELCOME_H = 844;

/** The violet backdrop of the welcome screen: circles and confetti, drawn in the mockup's 390×844 frame. */
function WelcomeBackdrop({ scale }: { scale: number }) {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', top: 0, left: 0, width: WELCOME_W * scale, height: WELCOME_H * scale }}>
      <Svg width={WELCOME_W * scale} height={WELCOME_H * scale} viewBox={`0 0 ${WELCOME_W} ${WELCOME_H}`} aria-hidden>
        <Circle cx={340} cy={120} r={140} fill={colors.headCircle} />
        <Circle cx={30} cy={560} r={120} fill={colors.headCircleDeep} />
        <Circle cx={70} cy={170} r={7} fill={colors.lime} />
        <Circle cx={320} cy={430} r={6} fill={colors.sun} />
        <Rect x={300} y={250} width={12} height={12} rx={3} fill={colors.coral} transform="rotate(20 306 256)" />
        <Ellipse cx={195} cy={470} rx={96} ry={16} fill={colors.violetDeep} />
      </Svg>
    </View>
  );
}

/** The mascot says hello; tapping it cycles its lines. Full-bleed violet, as in the mockup (390×844: Kett at 75,200, bubble at 228,150, brand at 520, buttons pinned at the bottom). */
function Welcome({ onContinue }: StepProps) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bp = useBreakpoint();
  const router = useRouter();
  const { session } = useAuth();
  const feedback = useFeedback();
  const [taps, setTaps] = useState(0);
  const lines = en.onboarding.welcomeHi;
  // Fit the mockup's 390×844 frame inside the window (centred); only the window's own height stretches the frame.
  const scale = Math.min(1, width / WELCOME_W);
  const frameW = bp === 'compact' ? WELCOME_W * scale : Math.max(WELCOME_W * scale, 390);
  const frameH = height;
  const white = colors.onViolet;
  const bubble = {
    position: 'absolute' as const,
    left: 228 * scale,
    top: 150 * scale,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    backgroundColor: colors.card,
    ...solidShadow(colors.violetDeep, 4),
  };
  const primary = {
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.lime,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...solidShadow(colors.limeShadow, 6),
  };
  const secondary = {
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...solidShadow(colors.violetDeep, 5),
  };
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.head }}>
      <View style={{ width: frameW, height: frameH, overflow: 'hidden' }}>
        <WelcomeBackdrop scale={scale} />
        <View pointerEvents="none" style={bubble}>
          <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.title, fontSize: 16, lineHeight: 21, color: colors.violetText }}>{lines[taps % lines.length]}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en.onboarding.welcomeSay}
          onPress={() => {
            feedback('choice');
            setTaps((n) => n + 1);
          }}
          style={{ position: 'absolute', left: 75 * scale, top: 200 * scale, width: 240 * scale, height: 260 * scale }}
        >
          <Mascot kind="kett" mood={taps % 2 ? 'cheer' : 'happy'} size={240 * scale} decorative />
        </Pressable>
        <View style={{ position: 'absolute', left: 24 * scale, right: 24 * scale, top: 520 * scale, alignItems: 'center', gap: 8 }}>
          <Text accessibilityRole="header" aria-level={1} style={{ fontFamily: fonts.title, fontSize: 40 * scale, lineHeight: 48 * scale, letterSpacing: -0.5, color: white }}>{c.welcome.brand}</Text>
          <Text style={{ fontFamily: fonts.label, fontSize: 18 * scale, lineHeight: 25 * scale, textAlign: 'center', color: white }}>{c.welcome.tagline}</Text>
        </View>
        <View style={{ position: 'absolute', left: 20 * scale, right: 20 * scale, bottom: insets.bottom + 34, gap: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={c.welcome.cta} onPress={onContinue} style={primary}>
            <Text style={{ fontFamily: fonts.title, fontSize: 18, lineHeight: 24, color: colors.onAccent }}>{c.welcome.cta}</Text>
          </Pressable>
          {session ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel={en.onboarding.haveAccount} onPress={() => router.replace('/sign-in?mode=login')} style={secondary}>
              <Text style={{ fontFamily: fonts.title, fontSize: 16, lineHeight: 21, color: colors.violetText }}>{en.onboarding.haveAccount}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function Goal({ answers, update }: StepProps) {
  return (
    <Field name="goalType">
      <ChoiceCardGroup options={opts(GOALS, c.goal.options)} icons={GOAL_ICONS} value={answers.goalType ? [answers.goalType] : []} onChange={(v) => update({ goalType: v[0] })} />
    </Field>
  );
}

function Basics({ answers, update }: StepProps) {
  const { colors, spacing } = useTheme();
  const units = answers.units ?? 'metric';
  useDefaults({ units: 'metric', age: 30, heightCm: 170, weightKg: 70 }, answers.age === undefined, update);
  const imperial = units === 'imperial';
  const heightCm = answers.heightCm ?? 170;
  const weightKg = answers.weightKg ?? 70;
  const age = answers.age ?? 30;
  const heightInches = Math.round(cmToIn(heightCm));
  const weightLb = Math.round(kgToLb(weightKg));
  const [wheel, setWheel] = useState<'age' | 'height' | 'weight' | null>(null);
  const fmtHeight = (inches: number) => {
    const { feet, inches: i } = cmToFtIn(inToCm(inches));
    return `${feet}′ ${Math.round(i)}″`;
  };
  const valueCard = { backgroundColor: colors.card, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 12, gap: 2, ...solidShadow(colors.cardShadow, 4) } as const;
  const valueText = { fontFamily: fonts.title, fontSize: 26, lineHeight: 30, color: colors.ink } as const;
  const unitText = { fontSize: 14, lineHeight: 18, fontWeight: '800' as const, color: colors.muted };
  const label = { fontFamily: fonts.label, fontSize: 13, lineHeight: 17, fontWeight: '800' as const, color: colors.muted };
  return (
    <>
      <Section>
        <Field name="sex">
          <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: 16, padding: 4, gap: 4, ...solidShadow(colors.cardShadow, 4) }}>
            {[...SEXES].reverse().map((s) => {
              const on = answers.sex === s;
              return (
                <Pressable
                  key={s}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  aria-checked={on}
                  accessibilityLabel={c.basics.sex[s]}
                  onPress={() => update({ sex: s })}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.violet : 'transparent',
                    ...(on ? solidShadow(colors.violetDeep, 3) : null),
                  }}
                >
                  <Text style={{ fontFamily: fonts.title, fontSize: 14, color: on ? colors.onViolet : colors.muted }}>{c.basics.sex[s]}</Text>
                </Pressable>
              );
            })}
          </View>
        </Field>
        <Field name="units">
          <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: 14, padding: 4, gap: 4, ...solidShadow(colors.cardShadow, 3) }}>
            {UNIT_SYSTEMS.map((u) => {
              const on = units === u;
              return (
                <Pressable
                  key={u}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  aria-checked={on}
                  accessibilityLabel={c.basics.units[u]}
                  onPress={() => update({ units: u })}
                  style={{
                    flex: 1,
                    height: 36,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.violet : 'transparent',
                    ...(on ? solidShadow(colors.violetDeep, 3) : null),
                  }}
                >
                  <Text style={{ fontFamily: fonts.title, fontSize: 13, color: on ? colors.onViolet : colors.muted }}>{c.basics.units[u]}</Text>
                </Pressable>
              );
            })}
          </View>
        </Field>
      </Section>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch' }}>
        <View style={{ width: 132, borderRadius: 26, ...solidShadow(colors.violetShadow, 5) }}>
          <BodyPreview sex={answers.sex} heightCm={heightCm} weightKg={weightKg} />
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          <View style={valueCard}>
            <Field name="age">
              <Text style={label}>{c.basics.age}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={en.common.wheel.choose(c.basics.age)} onPress={() => setWheel('age')} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'baseline', gap: 4, minHeight: 36 }}>
                <Text style={valueText}>{age}</Text>
                <Text style={unitText}>years</Text>
              </Pressable>
              <Slider hideHeader color={colors.violet} label={c.basics.age} value={age} min={Limits.age.min} max={Limits.age.max} format={(v) => `${v} years`} onChange={(age) => update({ age })} />
            </Field>
          </View>
          <View style={valueCard}>
            <Field name="heightCm">
              <Text style={label}>{c.basics.height}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={en.common.wheel.choose(c.basics.height)} onPress={() => setWheel('height')} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'baseline', gap: 4, minHeight: 36 }}>
                {imperial ? (
                  <Text style={valueText}>{fmtHeight(heightInches)}</Text>
                ) : (
                  <>
                    <Text style={valueText}>{heightCm}</Text>
                    <Text style={unitText}>cm</Text>
                  </>
                )}
              </Pressable>
              {imperial ? (
                <Slider hideHeader color={colors.violet} label={c.basics.height} value={heightInches} min={40} max={98} format={fmtHeight} onChange={(i) => update({ heightCm: Math.round(inToCm(i)) })} />
              ) : (
                <Slider hideHeader color={colors.violet} label={c.basics.height} value={heightCm} min={Limits.heightCm.min} max={Limits.heightCm.max} format={(v) => `${v} cm`} onChange={(heightCm) => update({ heightCm })} />
              )}
            </Field>
          </View>
          <View style={valueCard}>
            <Field name="weightKg">
              <Text style={label}>{c.basics.weight}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={en.common.wheel.choose(c.basics.weight)} onPress={() => setWheel('weight')} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'baseline', gap: 4, minHeight: 36 }}>
                <Text style={valueText}>{imperial ? weightLb : weightKg}</Text>
                <Text style={unitText}>{imperial ? 'lb' : 'kg'}</Text>
              </Pressable>
              {imperial ? (
                <Slider hideHeader color={colors.violet} label={c.basics.weight} value={weightLb} min={66} max={550} format={(v) => `${v} lb`} onChange={(lb) => update({ weightKg: round1(lbToKg(lb)) })} />
              ) : (
                <Slider hideHeader color={colors.violet} label={c.basics.weight} value={weightKg} min={30} max={250} step={0.5} format={(v) => `${v} kg`} onChange={(weightKg) => update({ weightKg })} />
              )}
            </Field>
          </View>
        </View>
      </View>
      <BottomSheet
        visible={wheel !== null}
        onClose={() => setWheel(null)}
        title={wheel === 'age' ? c.basics.age : wheel === 'height' ? c.basics.height : wheel === 'weight' ? c.basics.weight : undefined}
        closeLabel={en.common.close}
      >
        <View style={{ gap: spacing.lg }}>
          {wheel === 'age' ? (
            <WheelField rows={5} label={c.basics.age} value={age} min={Limits.age.min} max={Limits.age.max} format={(v) => `${v} years`} onChange={(age) => update({ age })} />
          ) : null}
          {wheel === 'height' ? (
            imperial ? (
              <WheelField rows={5} label={c.basics.height} value={heightInches} min={40} max={98} format={fmtHeight} onChange={(i) => update({ heightCm: Math.round(inToCm(i)) })} />
            ) : (
              <WheelField rows={5} label={c.basics.height} value={heightCm} min={Limits.heightCm.min} max={Limits.heightCm.max} format={(v) => `${v} cm`} onChange={(heightCm) => update({ heightCm })} />
            )
          ) : null}
          {wheel === 'weight' ? (
            imperial ? (
              <WheelField rows={5} label={c.basics.weight} value={weightLb} min={66} max={550} format={(v) => `${v} lb`} onChange={(lb) => update({ weightKg: round1(lbToKg(lb)) })} />
            ) : (
              <WheelField rows={5} label={c.basics.weight} value={weightKg} min={30} max={250} step={0.5} format={(v) => `${v} kg`} onChange={(weightKg) => update({ weightKg })} />
            )
          ) : null}
          <Button label={en.common.wheel.done} onPress={() => setWheel(null)} />
        </View>
      </BottomSheet>
    </>
  );
}

function Target({ answers, update }: StepProps) {
  const imperial = answers.units === 'imperial';
  const current = answers.weightKg ?? 70;
  const target = answers.targetWeightKg ?? current;
  return (
    <>
      <Field name="targetWeightKg">
        {imperial ? (
          <WheelField label={c.target.targetLabel} value={Math.round(kgToLb(target))} min={66} max={550} format={(v) => `${v} lb`} onChange={(lb) => update({ targetWeightKg: round1(lbToKg(lb)) })} />
        ) : (
          <WheelField label={c.target.targetLabel} value={target} min={30} max={250} step={0.5} format={(v) => `${v} kg`} onChange={(targetWeightKg) => update({ targetWeightKg })} />
        )}
      </Field>
      {answers.goalType === 'cut' ? (
        <Section title={c.target.paceLabel}>
          <ChipGroup options={opts(CUT_PACES, c.target.pace)} value={answers.cutPace ? [answers.cutPace] : []} onChange={(v) => update({ cutPace: v[0] })} />
        </Section>
      ) : null}
    </>
  );
}

function Experience({ answers, update }: StepProps) {
  const lifts = answers.referenceLifts ?? {};
  const set = (k: 'squatKg' | 'benchKg' | 'deadliftKg', v: number) => update({ referenceLifts: { ...lifts, [k]: v === 0 ? undefined : v } });
  const fmt = (v: number) => (v === 0 ? c.experience.notSet : `${v} kg`);
  return (
    <>
      <Field name="experience">
        <ChoiceCardGroup options={opts(EXERCISE_LEVELS, c.experience.options)} icons={LEVEL_ICONS} value={answers.experience ? [answers.experience] : []} onChange={(v) => update({ experience: v[0] })} />
      </Field>
      <Section title={c.experience.liftsTitle}>
        <Field name="referenceLifts.squatKg">
          <WheelField label={c.experience.squat} value={lifts.squatKg ?? 0} min={0} max={300} step={2.5} format={fmt} onChange={(v) => set('squatKg', v)} />
        </Field>
        <Field name="referenceLifts.benchKg">
          <WheelField label={c.experience.bench} value={lifts.benchKg ?? 0} min={0} max={250} step={2.5} format={fmt} onChange={(v) => set('benchKg', v)} />
        </Field>
        <Field name="referenceLifts.deadliftKg">
          <WheelField label={c.experience.deadlift} value={lifts.deadliftKg ?? 0} min={0} max={350} step={2.5} format={fmt} onChange={(v) => set('deadliftKg', v)} />
        </Field>
      </Section>
    </>
  );
}

function Availability({ answers, update }: StepProps) {
  const { colors } = useTheme();
  useDefaults({ daysPerWeek: 3, sessionMinutes: 45 }, answers.daysPerWeek === undefined, update);
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const selectedDays = answers.preferredDays ?? [];
  const toggleDay = (d: (typeof WEEKDAYS)[number]) => {
    const next = selectedDays.includes(d)
      ? selectedDays.filter((x) => x !== d)
      : [...selectedDays, d];
    update({ preferredDays: next });
  };
  return (
    <>
      <Field name="daysPerWeek">
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            paddingVertical: 14,
            paddingHorizontal: 16,
            gap: 10,
            ...solidShadow(colors.cardShadow, 4),
          }}
        >
          <Text style={{ fontSize: 15, fontFamily: fonts.title, color: colors.ink }}>
            {c.availability.days}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([2, 3, 4, 5, 6] as const).map((n) => {
              const on = answers.daysPerWeek === n;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${n} days`}
                  onPress={() => update({ daysPerWeek: n })}
                  style={{
                    flex: 1,
                    height: 54,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.violet : colors.surfaceAlt,
                    ...solidShadow(on ? colors.violetDeep : colors.divider, 4),
                  }}
                >
                  <Text
                    style={{
                      fontSize: 22,
                      fontFamily: fonts.title,
                      color: on ? colors.onViolet : colors.ink,
                    }}
                  >
                    {n}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Field>
      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: 24,
          paddingVertical: 14,
          paddingHorizontal: 16,
          gap: 10,
          ...solidShadow(colors.cardShadow, 4),
        }}
      >
        <Text style={{ fontSize: 15, fontFamily: fonts.title, color: colors.ink }}>
          {c.availability.preferred}
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {WEEKDAYS.map((d, i) => {
            const on = selectedDays.includes(d);
            return (
              <Pressable
                key={d}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={c.availability.weekdays[d]}
                onPress={() => toggleDay(d)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? colors.lime : colors.card,
                  borderWidth: on ? 0 : 2.5,
                  borderStyle: 'dashed',
                  borderColor: colors.divider,
                  ...(on ? solidShadow(colors.limeShadow, 3) : {}),
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontFamily: fonts.title,
                    color: on ? colors.onAccent : colors.muted,
                  }}
                >
                  {dayLabels[i]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Field name="sessionMinutes">
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            paddingVertical: 14,
            paddingHorizontal: 16,
            gap: 10,
            ...solidShadow(colors.cardShadow, 4),
          }}
        >
          <Text style={{ fontSize: 15, fontFamily: fonts.title, color: colors.ink }}>
            {c.availability.minutes}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {SESSION_MINUTES.map((m) => {
              const on = answers.sessionMinutes === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${m} min`}
                  onPress={() => update({ sessionMinutes: m })}
                  style={{
                    flex: 1,
                    height: 62,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.spotlight : colors.surfaceAlt,
                    ...solidShadow(on ? colors.cardShadow : colors.divider, 4),
                  }}
                >
                  <Text
                    style={{
                      fontSize: 20,
                      fontFamily: fonts.title,
                      color: on ? colors.onSpotlight : colors.ink,
                    }}
                  >
                    {m}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontFamily: fonts.label,
                      color: on ? colors.onSpotlight : colors.ink,
                    }}
                  >
                    min
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Field>
    </>
  );
}

const PLACE_ICONS: Record<Place, IconName> = { full: 'barbell', basic: 'business', home: 'home', none: 'body' };

/** Tint tile and deep border/icon colour per place (docs/design/playful/prototype/OnbGear.html). */
const PLACE_TONES: Record<Place, { tint: (colors: ReturnType<typeof useTheme>['colors']) => string; deep: (colors: ReturnType<typeof useTheme>['colors']) => string }> = {
  full: { tint: (colors) => colors.violetTint, deep: (colors) => colors.violetDeep },
  basic: { tint: (colors) => colors.skyTint, deep: (colors) => colors.skyStrong },
  home: { tint: (colors) => colors.tealTint, deep: (colors) => colors.tealDeep },
  none: { tint: (colors) => colors.coralTint, deep: (colors) => colors.coralStrong },
};

/** Full gym, basic gym, at home (with what you own) or nothing: saved in the location and equipment answers. */
function Equipment({ answers, update }: StepProps) {
  const { colors, spacing } = useTheme();
  const feedback = useFeedback();
  const place = placeOf(answers.location, answers.equipment);
  const labels = c.equipment.places;
  const have = answers.equipment ?? [];
  const toggleItem = (item: (typeof HOME_ITEMS)[number]) => {
    const cur = have as string[];
    update({ equipment: cur.includes(item) ? cur.filter((e) => e !== item) : [...cur, item] } as never);
  };
  return (
    <>
      <Field name="location">
        <View accessibilityRole="radiogroup" accessibilityLabel={c.equipment.title} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {PLACES.map((p) => {
            const on = place === p;
            const tones = PLACE_TONES[p];
            const deep = tones.deep(colors);
            return (
              <Pressable
                key={p}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                accessibilityLabel={`${labels[p].label}. ${labels[p].hint}`}
                onPress={() => {
                  if (!on) feedback('choice');
                  update(placeAnswers(p, answers.equipment));
                }}
                style={[
                  {
                    flexBasis: '46%' as const,
                    flexGrow: 1,
                    minHeight: 96,
                    borderRadius: 22,
                    padding: 12,
                    backgroundColor: colors.card,
                    alignItems: 'flex-start' as const,
                    justifyContent: 'space-between' as const,
                    borderWidth: 3,
                    borderColor: on ? deep : 'transparent',
                    marginBottom: on ? 5 : 4,
                  },
                  solidShadow(on ? deep : colors.cardShadow, on ? 5 : 4),
                ]}
              >
                <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: on ? deep : tones.tint(colors), alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={PLACE_ICONS[p]} size={26} color={on ? colors.onViolet : deep} />
                </View>
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ fontFamily: fonts.title, fontSize: 15, lineHeight: 20 }}>{labels[p].label}</Text>
                  <Text style={{ fontFamily: fonts.label, fontSize: 11, lineHeight: 15, color: colors.muted }}>{labels[p].hint}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Field>
      <Field name="equipment">
        {place === 'home' ? (
          <Card style={{ borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14, gap: 10, marginBottom: 4, ...solidShadow(colors.cardShadow, 4) }}>
            <Text style={{ fontFamily: fonts.title, fontSize: 15, lineHeight: 20 }}>{c.equipment.equipmentTitle}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {HOME_ITEMS.map((item) => {
                const on = have.includes(item);
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="checkbox"
                    accessibilityLabel={c.equipment.equipment[item]}
                    accessibilityState={{ checked: on }}
                    aria-checked={on}
                    onPress={() => {
                      if (!on) feedback('choice');
                      toggleItem(item);
                    }}
                    style={[
                      { height: 40, paddingHorizontal: 14, borderRadius: 14, justifyContent: 'center', backgroundColor: on ? colors.teal : colors.surfaceAlt, marginBottom: 3 },
                      solidShadow(on ? colors.tealDeep : colors.divider, 3),
                    ]}
                  >
                    <Text style={{ fontFamily: fonts.title, fontSize: 13, lineHeight: 18, color: on ? colors.onTeal : colors.ink }}>{c.equipment.equipment[item]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ) : null}
      </Field>
      {place ? (
        <View testID="exercise-count" accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.spotlight }}>
          <Text style={{ fontFamily: fonts.title, fontSize: 30, lineHeight: 36, fontWeight: '900', color: colors.lime, minWidth: 62 }}>{String(exerciseCount(have))}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.title, fontSize: 14, lineHeight: 19, color: colors.onViolet }}>{c.equipment.count}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.spotlightMuted }}>{c.equipment.countHint[place]}</Text>
          </View>
        </View>
      ) : null}
    </>
  );
}

function Injuries({ answers, update }: StepProps) {
  const note = answers.injuryNote ?? '';
  return (
    <>
      <ChipGroup multiple options={opts(CONTRAINDICATIONS, c.injuries.zones)} value={answers.contraindications ?? []} onChange={(contraindications) => update({ contraindications })} />
      <Field name="injuryNote">
        <TextField
          multiline
          maxLength={FREE_TEXT_MAX}
          value={note}
          placeholder={c.injuries.notePlaceholder}
          accessibilityLabel={c.injuries.notePlaceholder}
          onChangeText={(injuryNote) => update({ injuryNote })}
          style={{ borderRadius: 20, paddingHorizontal: 20 }}
        />
        <Text variant="caption" tone="muted">{c.injuries.noteLimit(note.length)}</Text>
      </Field>
    </>
  );
}

function Activity({ answers, update }: StepProps) {
  return (
    <Field name="activity">
      <ChoiceCardGroup options={opts(ACTIVITY_LEVELS, c.activity.options)} icons={ACTIVITY_ICONS} value={answers.activity ? [answers.activity] : []} onChange={(v) => update({ activity: v[0] })} />
    </Field>
  );
}

function Diet({ answers, update }: StepProps) {
  return (
    <>
      <Field name="diet">
        <ChipGroup options={opts(DIETS, c.diet.diet)} value={answers.diet ? [answers.diet] : []} onChange={(v) => update({ diet: v[0] })} />
      </Field>
      <Field name="mealsPerDay">
        <Section title={c.diet.meals}>
          <ChipGroup
            options={MEALS_PER_DAY.map((m) => ({ value: String(m), label: String(m) }))}
            value={answers.mealsPerDay ? [String(answers.mealsPerDay)] : []}
            onChange={(v) => v[0] && update({ mealsPerDay: Number(v[0]) as 3 | 4 | 5 | 6 })}
          />
        </Section>
      </Field>
    </>
  );
}

function Allergies({ answers, update }: StepProps) {
  useDefaults({ allergens: [], dislikes: [] }, answers.allergens === undefined, update);
  return (
    <>
      <Section title={c.allergies.allergensTitle}>
        <ChipGroup multiple options={opts(ALLERGENS, c.allergies.allergens)} value={answers.allergens ?? []} onChange={(allergens) => update({ allergens })} />
      </Section>
      <Section title={c.allergies.dislikesTitle}>
        <ChipGroup multiple options={DISLIKE_OPTIONS.map((d) => ({ value: d, label: d[0].toUpperCase() + d.slice(1) }))} value={answers.dislikes ?? []} onChange={(dislikes) => update({ dislikes })} />
      </Section>
    </>
  );
}

function Budget({ answers, update }: StepProps) {
  return (
    <>
      <Section title={c.budget.budgetTitle}>
        <ChipGroup options={opts(BUDGETS, c.budget.budget)} value={answers.budget ? [answers.budget] : []} onChange={(v) => update({ budget: v[0] })} />
      </Section>
      <Section title={c.budget.cookingTitle}>
        <ChipGroup
          options={COOKING_MINUTES.map((m) => ({ value: String(m), label: c.budget.cookingMinutes(m) }))}
          value={answers.cookingMinutes ? [String(answers.cookingMinutes)] : []}
          onChange={(v) => update({ cookingMinutes: v[0] ? (Number(v[0]) as 15 | 30 | 45 | 60) : undefined })}
        />
      </Section>
    </>
  );
}

/** The mascot picker: the pick is the coach style, and the coach you see from here on. */
function CoachStyleStep({ answers, update }: StepProps) {
  return <CoachPicker style={parseCoachStyle(answers.coachStyle)} onPick={(coachStyle) => update({ coachStyle })} />;
}

const CONSENT_KEYS = ['terms', 'privacy', 'healthData', 'disclaimer'] as const;

function Consents({ answers, update }: StepProps) {
  const cur = answers.consents;
  const base = { terms: false, privacy: false, healthData: false, disclaimer: false, notifications: false, ...cur };
  const toggle = (k: keyof typeof base) => update({ consents: { ...base, [k]: !base[k] } as never });
  const router = useRouter();
  const links = [
    ['terms', c.consents.readTerms],
    ['privacy', c.consents.readPrivacy],
    ['health', c.consents.readHealth],
  ] as const;
  return (
    <Card style={{ gap: 12 }}>
      {CONSENT_KEYS.map((k) => (
        <Field key={k} name={`consents.${k}`}>
          <Chip label={c.consents[k]} selected={base[k]} onPress={() => toggle(k)} />
        </Field>
      ))}
      <Chip label={c.consents.notifications} selected={base.notifications} onPress={() => toggle('notifications')} />
      {links.map(([doc, label]) => (
        <Button key={doc} label={label} variant="ghost" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc } })} />
      ))}
    </Card>
  );
}

export const STEP_BODIES: Record<StepId, (p: StepProps) => ReactNode> = {
  welcome: Welcome,
  goal: Goal,
  basics: Basics,
  target: Target,
  experience: Experience,
  availability: Availability,
  equipment: Equipment,
  injuries: Injuries,
  activity: Activity,
  diet: Diet,
  allergies: Allergies,
  budget: Budget,
  coachStyle: CoachStyleStep,
  consents: Consents,
};
