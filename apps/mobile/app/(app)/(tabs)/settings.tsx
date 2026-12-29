import { useEffect, useMemo, useState } from 'react';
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
import { useThemePreference } from '../../../src/theme';
import { Button, ListRow, ListSection, PageHeader, PromoBanner, Screen, StatGrid, Text, useToast, Mascot } from '../../../src/ui';

const t = en.home;

/** Settings: a summary, then every setting as a row with its current value; the controls are on the row's own screen. */
function SettingsTab() {
  const { user } = useAuth();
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
  const [sub, setSub] = useState<SubscriptionSummary | null>(null);
  useEffect(() => {
    if (!user) return;
    void fetchFinishedSessions(user.id).then((rows) => setSummary(sessionStats(rows)), () => undefined);
    void fetchMySubscription(user.id).then(setSub, () => undefined);
  }, [user]);
  const planDays = useMemo(() => {
    if (planState.status !== 'ready') return null;
    const w = WorkoutPlanSchema.safeParse((planState.data.workoutResult as { plan?: unknown } | null)?.plan);
    return w.success ? w.data.days.length : null;
  }, [planState]);
  const onOff = (v: boolean | null) => (v === null ? undefined : v ? t.rows.on : t.rows.off);

  return (
    <Screen variant="reading">
        <PageHeader title={t.settingsTitle} />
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
