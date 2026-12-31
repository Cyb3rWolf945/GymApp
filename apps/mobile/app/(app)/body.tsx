import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthProvider';
import { en } from '../../src/copy/en';
import { useBodyProfile } from '../../src/progress/useBodyProfile';
import { fetchWeights } from '../../src/progress/api';
import { fonts, solidShadow, useTheme } from '../../src/theme';
import { BodyFig, Icon, Screen, Slider, Text } from '../../src/ui';

const p = en.home.progress.hero;
type BodyValues = { kg: number; fat: number; muscle: number };
type Heat = 'push' | 'legs' | 'both' | 'off';
const HEATS: Heat[] = ['push', 'legs', 'both', 'off'];
const heatOf = (h: Heat): 'none' | 'push' | 'legs' | 'all' => (h === 'off' ? 'none' : h === 'both' ? 'all' : h);

function Key({ color, label, dashed = false }: { color: string; label: string; dashed?: boolean }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <View aria-hidden style={dashed ? { width: 14, height: 0, borderTopWidth: 3, borderStyle: 'dashed', borderColor: color } : { width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text style={{ fontSize: 11, fontFamily: fonts.label, color: colors.ink }}>{label}</Text>
    </View>
  );
}

export default function BodyScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const profile = useBodyProfile();
  const { colors, spacing } = useTheme();
  const [weights, setWeights] = useState<number[]>([]);
  const [which, setWhich] = useState<'now' | 'goal'>('now');
  const [heat, setHeat] = useState<Heat>('push');
  const [now, setNow] = useState<BodyValues>({ kg: 78.4, fat: 18, muscle: 50 });
  const [goal, setGoal] = useState<BodyValues>({ kg: 75, fat: 13, muscle: 68 });
  const loaded = useRef(false);

  useEffect(() => {
    if (!user) return;
    let on = true;
    void fetchWeights(user.id).then((rows) => { if (on) setWeights(rows.map((r) => r.kg)); }, () => undefined);
    return () => { on = false; };
  }, [user]);

  const latest = weights.length ? weights[weights.length - 1]! : profile.weightKg;
  useEffect(() => {
    if (loaded.current || latest === null || latest === undefined) return;
    loaded.current = true;
    const kg = Math.min(120, Math.max(50, latest));
    setNow({ kg, fat: 18, muscle: 50 });
    setGoal({ kg: Math.min(120, Math.max(50, profile.targetWeightKg ?? kg - 3.4)), fat: 13, muscle: 68 });
  }, [latest, profile.targetWeightKg]);

  const values = which === 'now' ? now : goal;
  const other = which === 'now' ? goal : now;
  const setValue = (key: keyof BodyValues) => (v: number) =>
    (which === 'now' ? setNow : setGoal)((cur) => ({ ...cur, [key]: v }));

  const sliderRow = (label: string, key: keyof BodyValues, min: number, max: number, step: number, format: (v: number) => string) => (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 18, paddingVertical: 6, paddingHorizontal: 14 }, solidShadow(colors.cardShadow, 4)]}>
      <View style={{ width: 76 }}>
        <Text style={{ fontSize: 12, fontFamily: fonts.label, color: colors.muted }}>{label}</Text>
        <Text style={{ fontSize: 17, fontFamily: fonts.title, color: colors.ink }}>{format(values[key])}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Slider label={label} value={values[key]} min={min} max={max} step={step} onChange={setValue(key)} format={format} hideHeader color={colors.violet} />
      </View>
    </View>
  );

  return (
    <Screen variant="reading" hideNav style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en.common.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/progress'))}
          style={[{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }, solidShadow(colors.cardShadow, 4)]}
        >
          <Icon name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text style={{ flex: 1, fontSize: 23, lineHeight: 28, fontFamily: fonts.title, color: colors.ink }} numberOfLines={1}>{en.home.progress.bodyCard.title}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={p.which} style={[{ flexDirection: 'row', borderRadius: 14, padding: 3, backgroundColor: colors.card }, solidShadow(colors.cardShadow, 3)]}>
          {(['now', 'goal'] as const).map((v) => {
            const on = which === v;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityLabel={v === 'now' ? p.now : p.goal}
                accessibilityState={{ checked: on }}
                aria-checked={on}
                onPress={() => setWhich(v)}
                style={{ height: 36, paddingHorizontal: 12, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.violet : 'transparent' }}
              >
                <Text style={{ fontSize: 13, fontFamily: fonts.title, color: on ? colors.onViolet : colors.muted }}>{v === 'now' ? p.now : p.goal}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ height: 372, borderRadius: 30, backgroundColor: colors.violetTint, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', ...solidShadow(colors.violetShadow, 6) }}>
        <Svg width={350} height={372} viewBox="0 0 350 372" style={{ position: 'absolute' }} aria-hidden>
          <Circle cx={175} cy={170} r={130} fill={colors.card} opacity={0.34} />
          <Circle cx={175} cy={170} r={92} fill={colors.card} opacity={0.42} />
        </Svg>
        <View style={{ width: 176, height: 352 }}>
          <BodyFig kg={values.kg} fat={values.fat} muscle={values.muscle} sex={profile.sex} heat={heatOf(heat)} tone={which === 'now' ? 'violet' : 'lime'} width={176} height={352} testID="body-fig" />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: 87, top: 12, width: 176, height: 352 }}>
          <BodyFig kg={other.kg} fat={other.fat} muscle={other.muscle} sex={profile.sex} outline tone={which === 'now' ? 'lime' : 'violet'} width={176} height={352} />
        </View>
        <View style={{ position: 'absolute', left: 12, top: 12, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.card }}>
          <Text style={{ fontSize: 12, fontFamily: fonts.title, color: colors.violetText }}>{`${which === 'now' ? p.now : p.goal} · ${p.front} view`}</Text>
        </View>
        <View style={{ position: 'absolute', right: 12, top: 12, gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, backgroundColor: colors.card }}>
          <Key color={colors.coral} label={p.workedLot} />
          <Key color={colors.sun} label={p.workedSome} />
          <Key color={colors.limeShadow} label={p.goal} dashed />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', bottom: -18, width: 190, height: 40, borderRadius: 20, backgroundColor: colors.violetShadow, opacity: 0.7 }} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 13, fontFamily: fonts.title, color: colors.muted }}>{p.weekHeat}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={p.heatLabel} style={{ flex: 1, flexDirection: 'row', borderRadius: 14, padding: 3, backgroundColor: colors.card, ...solidShadow(colors.cardShadow, 3) }}>
          {HEATS.map((h) => {
            const on = heat === h;
            return (
              <Pressable
                key={h}
                accessibilityRole="radio"
                accessibilityLabel={p.heat[h]}
                accessibilityState={{ checked: on }}
                aria-checked={on}
                onPress={() => setHeat(h)}
                style={{ flex: 1, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.violet : 'transparent' }}
              >
                <Text style={{ fontSize: 13, fontFamily: fonts.title, color: on ? colors.onViolet : colors.muted }}>{p.heat[h]}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 8, paddingBottom: spacing.md }}>
        {sliderRow(p.weight, 'kg', 50, 120, 0.5, (v) => `${v.toFixed(1)} kg`)}
        {sliderRow(p.fat, 'fat', 8, 35, 1, (v) => `${Math.round(v)}%`)}
        {sliderRow(p.muscle, 'muscle', 0, 100, 5, (v) => `${Math.round(v)}%`)}
      </View>
    </Screen>
  );
}
