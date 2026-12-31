import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { LEGAL_KINDS, TRIAL_DAYS, WorkoutPlanSchema, sessionStats, type SubscriptionSummary } from '@gymapp/shared';
import { signOut } from '../../../src/auth/authService';
import { useAuth } from '../../../src/auth/AuthProvider';
import { authCopy } from '../../../src/auth/copy';
import { SignInMethods } from '../../../src/auth/SignInMethods';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { useCoach } from '../../../src/coach/useCoach';
import { usePlanData } from '../../../src/home/usePlanData';
import { fetchMySubscription } from '../../../src/plan/api';
import { fetchFinishedSessions } from '../../../src/progress/api';
import { useWeeklyAdaptSetting } from '../../../src/plan/weekly';
import { usePushReminders } from '../../../src/push/usePushReminders';
import { useTips } from '../../../src/tour/useTips';
import { usePlateConfig } from '../../../src/workout/plateSettings';
import { supabase } from '../../../src/supabase';
import { solidShadow, useBreakpoint, useTheme, useThemePreference } from '../../../src/theme';
import { Button, Icon, ListRow, ListSection, PageHeader, PromoBanner, Screen, StatGrid, Switch, Text, useToast, Mascot } from '../../../src/ui';
import { ThemeMiniCard } from '../../../src/settings/ThemeMiniCard';
import { useToggles } from '../../../src/settings/toggles';

const t = en.home;
const S = t.settingsPage;

/** Settings: a summary, then every setting as a row with its current value; the controls are on the row's own screen. */
function SettingsTab() {
  const { user } = useAuth();
  const { colors, scheme, spacing } = useTheme();
  const compact = useBreakpoint() === 'compact';
  const toggles = useToggles();
  const router = useRouter();
  const toast = useToast();
  const push = usePushReminders();
  const weekly = useWeeklyAdaptSetting();
  const coach = useCoach();
  const tips = useTips();
  const appearance = useThemePreference();
  const plates = usePlateConfig();
  const { state: planState } = usePlanData();
  const [summary, setSummary] = useState<{ count: number; avgMinutes: number | null } | null>(null);
  const [unit, setUnit] = useState<'kg' | 'lb'>(plates.config.unit);
  const [sub, setSub] = useState<SubscriptionSummary | null>(null);
  useEffect(() => {
    if (!user) return;
    void fetchFinishedSessions(user.id).then((rows) => setSummary(sessionStats(rows)), () => undefined);
    void fetchMySubscription(user.id).then(setSub, () => undefined);
  }, [user]);
  useEffect(() => setUnit(plates.config.unit), [plates.config.unit]);
  const planDays = useMemo(() => {
    if (planState.status !== 'ready') return null;
    const w = WorkoutPlanSchema.safeParse((planState.data.workoutResult as { plan?: unknown } | null)?.plan);
    return w.success ? w.data.days.length : null;
  }, [planState]);
  const onOff = (v: boolean | null) => (v === null ? undefined : v ? t.rows.on : t.rows.off);
  const coachOthers = Object.entries(en.coach.mascots).filter(([k]) => k !== coach.kind).map(([, m]) => m.name).join(', ');
  const pickTheme = (v: 'light' | 'dark' | 'system') => {
    if (appearance.preference === v) return;
    appearance.setPreference(v);
    toast.show(en.appearance.toast[v], 'coach', { mascot: coach.kind });
  };
  const pickUnit = async (u: 'kg' | 'lb') => {
    if (u === unit) return;
    setUnit(u);
    void AsyncStorage.setItem('fuelift.units', u).catch(() => undefined);
    if (user) await supabase.from('profiles').update({ units: u === 'kg' ? 'metric' : 'imperial' } as never).eq('user_id', user.id);
    toast.show(S.saved, 'success');
  };
  const workoutReminderOn = push.supported ? !!push.enabled : toggles.toggles.workoutReminder;
  const changeWorkoutReminder = (value: boolean) => {
    if (push.supported) {
      void push.toggle();
      toast.show(S.saved, 'success');
      return;
    }
    changeToggle('workoutReminder', value);
  };
  const changeToggle = (key: 'workoutReminder' | 'mealReminders' | 'weeklyCheckin' | 'haptics' | 'sounds', value: boolean) => {
    toggles.toggle(key, value);
    toast.show(S.saved, 'success');
  };

  return (
    <Screen variant="reading">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {compact ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={en.common.back}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={[{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }, solidShadow(colors.cardShadow, 4)]}
            >
              <Icon name="chevron-back" size={22} color={colors.ink} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <PageHeader title={t.settingsTitle} />
          </View>
        </View>
        <View style={{ gap: spacing.lg }}>
          <ListSection title={S.reminders} grouped>
            <ListRow
              label={S.workoutReminder}
              subtitle={S.workoutHint}
              trailing={<Switch label={S.workoutReminder} value={workoutReminderOn} onValueChange={changeWorkoutReminder} />}
            />
            <ListRow
              label={S.mealReminders}
              subtitle={S.mealHint}
              trailing={<Switch label={S.mealReminders} value={toggles.toggles.mealReminders} onValueChange={(v) => changeToggle('mealReminders', v)} />}
            />
            <ListRow
              label={S.weeklyCheckin}
              subtitle={S.weeklyHint}
              last
              trailing={<Switch label={S.weeklyCheckin} value={toggles.toggles.weeklyCheckin} onValueChange={(v) => changeToggle('weeklyCheckin', v)} />}
            />
          </ListSection>

          <ListSection title={S.feel} grouped>
            <ListRow
              label={S.haptics}
              subtitle={S.hapticsHint}
              trailing={<Switch label={S.haptics} value={toggles.toggles.haptics} onValueChange={(v) => changeToggle('haptics', v)} />}
            />
            <ListRow
              label={S.sounds}
              subtitle={S.soundsHint}
              last
              trailing={<Switch label={S.sounds} value={toggles.toggles.sounds} onValueChange={(v) => changeToggle('sounds', v)} />}
            />
          </ListSection>

          <View style={{ gap: 6 }}>
            <Text accessibilityRole="header" aria-level={2} style={{ fontSize: 13, fontFamily: 'Nunito_900Black', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>{S.look}</Text>
            <View style={[{ backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 12 }, solidShadow(colors.cardShadow, 4)]}>
              <View accessibilityRole="radiogroup" accessibilityLabel={en.appearance.group} style={{ flexDirection: 'row', gap: 8 }}>
                {(['light', 'dark', 'system'] as const).map((v) => (
                  <ThemeMiniCard key={v} value={v} label={en.appearance.options[v]} selected={appearance.preference === v} kind={coach.kind} accessibilityLabel={`${en.appearance.options[v]} theme`} onPress={() => pickTheme(v)} />
                ))}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={scheme === 'dark' ? S.previewDark : S.previewLight} onPress={() => router.push('/')} hitSlop={8}>
                <Text style={{ fontSize: 13, fontFamily: 'Nunito_900Black', color: colors.violetText }}>{`${scheme === 'dark' ? S.previewDark : S.previewLight} ›`}</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ width: 92, fontSize: 15, fontFamily: 'Nunito_900Black', color: colors.ink }}>{S.weight}</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel={S.weight} style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.violetTint, borderRadius: 14, padding: 3 }}>
                  {(['kg', 'lb'] as const).map((u) => {
                    const on = unit === u;
                    return (
                      <Pressable
                        key={u}
                        accessibilityRole="radio"
                        accessibilityLabel={u === 'kg' ? S.kg : S.lb}
                        accessibilityState={{ checked: on }}
                        aria-checked={on}
                        onPress={() => void pickUnit(u)}
                        style={{ flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.ink : 'transparent' }}
                      >
                        <Text style={{ fontSize: 13, fontFamily: 'Nunito_900Black', color: on ? colors.onSpotlight : colors.muted }}>{u === 'kg' ? S.kg : S.lb}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={en.coach.rowLabel(en.coach.mascots[coach.kind].name)}
            onPress={() => router.push('/settings/coach')}
            style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.violetTint, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 14 }, solidShadow(colors.violetShadow, 4)]}
          >
            <Mascot kind={coach.kind} size={56} bob={false} decorative />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 15, fontFamily: 'Nunito_900Black', color: colors.ink }}>{en.coach.rowLabel(en.coach.mascots[coach.kind].name)}</Text>
              <Text style={{ fontSize: 12, fontFamily: 'Nunito_800ExtraBold', color: colors.violetText }}>{S.coachAlso(en.coach.styles[coach.style].label, coachOthers)}</Text>
            </View>
            <Text style={{ fontSize: 14, fontFamily: 'Nunito_900Black', color: colors.violetText }}>{en.coach.change}</Text>
          </Pressable>
        </View>

        {summary ? (
          <StatGrid
            stats={[
              { icon: 'barbell-outline', value: String(summary.count), label: t.summary.workouts },
              { icon: 'time-outline', value: summary.avgMinutes === null ? '–' : t.summary.minutes(summary.avgMinutes), label: t.summary.average },
              { icon: 'calendar-outline', value: planDays === null ? '–' : t.summary.planDays(planDays), label: t.summary.plan },
              { icon: 'ribbon-outline', value: sub === null ? '–' : sub.trialing ? t.summary.trialing(t.summary.tiers[sub.tier]) : t.summary.tiers[sub.tier], label: t.summary.subscription },
            ]}
          />
        ) : null}

        {sub && !sub.paid ? (
          <PromoBanner icon="ribbon-outline" title={t.summary.promoTitle} body={t.summary.promoBody(TRIAL_DAYS)} actionLabel={t.summary.promoCta} onAction={() => router.push('/paywall')} />
        ) : null}

        <ListSection title={t.account} grouped>
          <ListRow icon="mail-outline" label={t.rows.email} value={user?.email ?? ''} />
          <ListRow icon="person-outline" label={t.profile.link} onPress={() => router.push('/profile')} />
          <ListRow icon="bulb-outline" label={t.memory.link} onPress={() => router.push('/memory')} last />
        </ListSection>

        <SignInMethods />

        <ListSection title={t.rows.preferences} grouped>
          <ListRow icon="contrast-outline" label={en.appearance.title} value={en.appearance.options[appearance.preference]} onPress={() => router.push('/settings/appearance')} />
          <ListRow leading={<Mascot kind={coach.kind} size={36} bob={false} decorative />} label={en.coach.rowLabel(en.coach.mascots[coach.kind].name)} value={en.coach.change} onPress={() => router.push('/settings/coach')} />
          <ListRow icon="barbell-outline" label={en.plateSettings.title} value={`${plates.config.bar} ${plates.config.unit}`} onPress={() => router.push('/settings/plates')} />
          {weekly.enabled !== null ? <ListRow icon="sync-outline" label={t.weekly.settingsTitle} value={onOff(weekly.enabled)} onPress={() => router.push('/settings/weekly')} /> : null}
          <ListRow icon="notifications-outline" label={t.reminders.title} value={push.supported ? onOff(push.enabled) : undefined} onPress={() => router.push('/settings/reminders')} />
          <ListRow icon="help-circle-outline" label={en.tour.showAgain} onPress={() => void tips.reset().then((ok) => toast.show(ok ? en.tour.showAgainDone : en.tour.showAgainError, ok ? 'success' : 'error'))} last />
        </ListSection>

        <ListSection title={t.legal.title} grouped>
          {LEGAL_KINDS.map((k) => (
            <ListRow key={k} icon="document-text-outline" label={t.legal[k]} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: k } })} />
          ))}
          <ListRow icon="download-outline" label={t.data.title} onPress={() => router.push('/settings/data')} last />
        </ListSection>

        <Text variant="small" tone="muted">{en.health.disclaimer}</Text>
        <Button label={authCopy.signOut} variant="secondary" onPress={() => void signOut(supabase)} />
    </Screen>
  );
}

/** The screen, cross-fading in each time its tab is shown. */
export default function SettingsScreen() {
  return (
    <FocusFade>
      <SettingsTab />
    </FocusFade>
  );
}
