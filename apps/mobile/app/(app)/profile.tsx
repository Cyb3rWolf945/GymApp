import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { type PartialAnswers, type Weekday, buildPlanInputs, profileRows, scheduleFor, streakDays } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { en } from '../../src/copy/en';
import { useHaptics } from '../../src/motion';
import { fetchMySubscription } from '../../src/plan/api';
import { fetchProfileAnswers, fetchProfileHeader, type ProfileHeader } from '../../src/profile/api';
import { PROFILE_BADGES, earnedBadges, figureShape, joinedLabel, profileName, statValues, weightChangeLabel } from '../../src/profile/summary';
import { fetchFinishedSessions, fetchWeights } from '../../src/progress/api';
import { DEPTH, solidShadow, useBreakpoint, useTheme } from '../../src/theme';
import { Button, Card, EmptyState, Icon, type IconName, ListItem, Screen, ScreenSkeleton, Text, useToast } from '../../src/ui';

const t = en.home.profile;
const HERO_HEIGHT = 260;

/** Small white figure drawn in the amber hero: the same proportions as the onboarding preview, no invented data. */
function HeroFigure({ sex, heightCm, weightKg, tone }: { sex?: string; heightCm?: number; weightKg?: number; tone: string }) {
  const shape = useMemo(() => figureShape(sex, heightCm, weightKg), [sex, heightCm, weightKg]);
  const c = 60;
  const shoulders = 26 * shape.upper;
  const hips = 22 * shape.lower;
  return (
    <Svg width={120} height={240} viewBox="0 0 120 240" accessibilityRole="image" aria-label={en.home.profile.yourBody}>
      <Circle cx={c} cy={22} r={13} fill={tone} />
      <Path d={`M${c - shoulders} 44 Q${c} 36 ${c + shoulders} 44 L${c + shoulders - 6} 70 Q${c} 78 ${c - shoulders + 6} 70 Z`} fill={tone} />
      <Rect x={c - hips / 2} y={78} width={hips} height={40} rx={10} fill={tone} />
      <Rect x={c - hips / 2 - 4} y={120} width={hips + 8} height={18} rx={9} fill={tone} />
      <Rect x={c - hips / 2 - 6} y={140} width={hips / 2 - 2} height={54} rx={9} fill={tone} />
      <Rect x={c + 4} y={140} width={hips / 2 - 2} height={54} rx={9} fill={tone} />
      <Rect x={c - hips / 2 - 4} y={196} width={hips / 2 - 4} height={40} rx={7} fill={tone} />
      <Rect x={c + 4} y={196} width={hips / 2 - 4} height={40} rx={7} fill={tone} />
    </Svg>
  );
}

/** "Your profile": amber hero, name, stats, badges, quick links, then one row per onboarding question. */
export default function Profile() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors, spacing, typography } = useTheme();
  const title = typography.title;
  const heading = typography.heading;
  const caption = typography.caption;
  const bp = useBreakpoint();
  const toast = useToast();
  const haptic = useHaptics();
  const [answers, setAnswers] = useState<PartialAnswers | null | undefined>(undefined); // undefined = loading, null = failed
  const [header, setHeader] = useState<ProfileHeader | null>(null);
  const [planTier, setPlanTier] = useState<string | null>(null);
  // Real stats only: null until loaded (or when the call fails), never a made-up number.
  const [workouts, setWorkouts] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [change, setChange] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    void fetchProfileAnswers(user.id).then(setAnswers);
  }, [user]);
  useFocusEffect(load);
  useEffect(load, [load]);

  useEffect(() => {
    if (!user) return;
    void fetchMySubscription(user.id).then((s) => setPlanTier(en.home.summary.tiers[s.tier] ?? null), () => undefined).catch(() => undefined);
    void fetchProfileHeader(user.id).then((h) => {
      setHeader(h);
      void fetchWeights(user.id).then((w) => setChange(weightChangeLabel(w)), () => undefined).catch(() => undefined);
    }, () => undefined).catch(() => undefined);
    void Promise.all([fetchFinishedSessions(user.id), fetchProfileAnswers(user.id)])
      .then(([rows, a]) => {
        const finished = rows.map((r) => r.finishedAt).filter((f): f is string => Boolean(f));
        setWorkouts(finished.length);
        // The scheduled days, from the saved answers when the plan can be built: rest days keep a streak going.
        let scheduleOn: (d: Date) => readonly Weekday[] = () => [];
        if (a) {
          try {
            const days = buildPlanInputs(a as never).targets ? 1 : 0;
            if (typeof days === 'number' && days > 0) {
              const preferred = (a as { preferredDays?: Weekday[] }).preferredDays ?? [];
              const schedule = scheduleFor(0, preferred, (a as { workoutSchedule?: Weekday[] | null }).workoutSchedule ?? null);
              scheduleOn = () => schedule;
            }
          } catch {
            scheduleOn = () => [];
          }
        }
        setStreak(streakDays(finished, scheduleOn, new Date()));
      })
      .catch(() => undefined);
  }, [user]);

  const name = profileName(header?.displayName, user?.email) || t.you;
  const joined = joinedLabel(header?.createdAt);
  const stats = statValues({ workouts, streak, change });
  const earned = earnedBadges({ workouts, streak });

  const badgeMeta: Record<(typeof PROFILE_BADGES)[number], { bg: string; fg: string; icon: IconName; edge: string }> = {
    first10: { bg: colors.sunTint, fg: colors.onSun, icon: 'star', edge: colors.sunShadow },
    earlyBird: { bg: colors.skyTint, fg: colors.skyStrong, icon: 'sunny', edge: colors.skyShadow },
    proteinPro: { bg: colors.violetTint, fg: colors.violetText, icon: 'nutrition', edge: colors.violetShadow },
    thirtyDays: { bg: colors.surfaceAlt, fg: colors.muted, icon: 'lock-closed', edge: colors.track },
  };

  const menu: { key: 'community' | 'settings' | 'plan' | 'body'; label: string; icon: IconName; bg: string; fg: string; href: '/community' | '/settings' | '/paywall' | '/progress' }[] = [
    { key: 'community', label: t.community, icon: 'barbell', bg: colors.tealTint, fg: colors.onTealTint, href: '/community' },
    { key: 'settings', label: t.settings, icon: 'settings-outline', bg: colors.violetTint, fg: colors.violetText, href: '/settings' },
    { key: 'plan', label: t.planBilling, icon: 'checkmark-circle', bg: colors.sunTint, fg: colors.onSun, href: '/paywall' },
    { key: 'body', label: t.yourBody, icon: 'body', bg: colors.coralTint, fg: colors.coralStrong, href: '/progress' },
  ];

  const wide = bp !== 'compact';

  return (
    <Screen
      topColor={colors.sun}
      footer={<Button label={en.common.back} variant="ghost" onPress={() => router.back()} />}
    >
      {/* The amber hero: figure, Settings and Open 3D, over decorative circles. */}
      <View style={{ backgroundColor: colors.sun, borderRadius: 36, borderTopLeftRadius: 0, borderTopRightRadius: 0, height: HERO_HEIGHT, overflow: 'hidden', marginHorizontal: -24 }}>
        <Svg width="100%" height={HERO_HEIGHT} viewBox="0 0 390 270" style={{ position: 'absolute' }} aria-hidden>
          <Circle cx={320} cy={40} r={90} fill={colors.sunShadow} opacity={0.35} />
          <Circle cx={40} cy={250} r={80} fill={colors.sunShadow} opacity={0.35} />
        </Svg>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 20, alignItems: 'center' }}>
          <HeroFigure sex={header?.sex ?? undefined} heightCm={header?.heightCm ?? undefined} weightKg={header?.weightKg ?? undefined} tone={colors.card} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.settings}
          onPress={() => { haptic(); router.push('/settings'); }}
          style={[{ position: 'absolute', right: 16, top: 46, width: 44, height: 44, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }, solidShadow(colors.sunDeep, DEPTH.button)]}
        >
          <Icon name="settings-outline" size={22} color={colors.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.open3d}
          onPress={() => { haptic(); router.push('/progress'); }}
          style={[{ position: 'absolute', right: 16, bottom: 18, height: 40, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.spotlight, alignItems: 'center', justifyContent: 'center' }, solidShadow(colors.ink, DEPTH.button)]}
        >
          <Text style={{ color: colors.onSpotlight, fontSize: 13, lineHeight: 17, fontWeight: '900' }}>{t.open3d}</Text>
        </Pressable>
      </View>

      <View style={{ gap: spacing.md }}>
        {/* Name and join / plan line. */}
        <View style={{ gap: 2 }}>
          <Text accessibilityRole="header" style={[title, { color: colors.ink }]}>{name}</Text>
          <Text style={{ fontSize: 14, lineHeight: 19, fontWeight: '800', color: colors.muted }}>
            {joined ? `${t.joined(joined)} · ` : ''}
            <Text accessibilityRole="link" onPress={() => router.push('/paywall')} style={{ fontSize: 14, lineHeight: 19, fontWeight: '900', color: colors.accentText }}>
              {planTier ?? en.paywall.title}
            </Text>
          </Text>
        </View>

        {/* Chunky 3-column stats strip with 2px dividers. */}
        <View style={[{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 4 }, solidShadow(colors.cardShadow, DEPTH.button)]}>
          {[
            { key: 'workouts', value: stats.workouts, label: t.statWorkouts },
            { key: 'streak', value: stats.streak, label: t.statStreak },
            { key: 'start', value: stats.sinceStart, label: t.statSinceStart },
          ].map((s, i) => (
            <View key={s.key} style={{ flex: 1, alignItems: 'center', borderRightWidth: i < 2 ? 2 : 0, borderRightColor: colors.surfaceAlt }}>
              <Text style={{ fontSize: 22, lineHeight: 27, fontWeight: '900', color: colors.ink }}>{s.value}</Text>
              <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: '800', color: colors.muted }}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Badges: 4 equal pastel tiles; tapping says what unlocks them. */}
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={[heading, { color: colors.ink }]}>{t.badges}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {PROFILE_BADGES.map((id) => {
              const meta = badgeMeta[id];
              const got = earned[id];
              const copy = t.badgesCopy[id];
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={got ? t.badgeEarned(copy.name) : t.badgeLocked(copy.name)}
                  onPress={() => { haptic(); toast.show(got ? t.badgeEarned(copy.name) : t.badgeLocked(copy.name), got ? 'record' : 'coach', { detail: copy.need }); }}
                  style={[{ flex: 1, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: meta.bg, opacity: got ? 1 : 0.75 }, solidShadow(meta.edge, DEPTH.button)]}
                >
                  <Icon name={got ? meta.icon : 'lock-closed'} size={26} color={meta.fg} />
                  <Text style={[caption, { fontSize: 11, lineHeight: 14, fontWeight: '900', color: meta.fg }]} numberOfLines={1}>{copy.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Quick navigation: chunky card, 4 rows with a tinted 34x34 icon dot and a chevron. */}
        <View style={[{ backgroundColor: colors.card, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 4 }, solidShadow(colors.cardShadow, DEPTH.button)]}>
          {menu.map((m, i) => (
            <Pressable
              key={m.key}
              accessibilityRole="button"
              accessibilityLabel={m.label}
              onPress={() => { haptic(); router.push(m.href); }}
              style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, borderTopWidth: i ? 2 : 0, borderTopColor: colors.surfaceAlt }]}
            >
              <View style={{ width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: m.bg }}>
                <Icon name={m.icon} size={18} color={m.fg} />
              </View>
              <Text style={{ flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '900', color: colors.ink }}>{m.label}</Text>
              <Icon name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      </View>

      {/* The onboarding answers: one row per question, each opening the same step screen the quiz uses. */}
      <View style={{ maxWidth: wide ? 720 : undefined, alignSelf: 'center', width: '100%', gap: spacing.xs }}>
        <Text variant="display" accessibilityRole="header">{t.title}</Text>
        <Text tone="muted">{t.intro}</Text>
        {answers === undefined ? <ScreenSkeleton title={false} cards={3} label={en.common.loading} /> : null}
        {answers === null ? <EmptyState kind="error" title={t.loadError} actionLabel={t.retry} onAction={load} /> : null}
        {answers ? (
          <Card style={{ gap: spacing.xs }}>
            {profileRows(answers).map((id) => (
              <ListItem key={id} title={t.rows[id]} trailing={<Text tone="muted">›</Text>} onPress={() => router.push(`/profile/${id}`)} />
            ))}
            {/* Foods liked and avoided and favourite meals live on the Nutrition tab: one place, reachable from here too. */}
            <ListItem key="tastes" title={t.tastes} subtitle={t.tastesHint} trailing={<Text tone="muted">›</Text>} onPress={() => router.push('/nutrition')} />
            <ListItem key="community" title={t.community} subtitle={t.communityHint} trailing={<Text tone="muted">›</Text>} onPress={() => router.push('/community')} />
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}
