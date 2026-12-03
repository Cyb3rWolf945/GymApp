import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { en } from '../../src/copy/en';
import { FadeSlideIn } from '../../src/motion';
import { GenerationSteps } from '../../src/plan/GenerationSteps';
import { notifyPlanChanged } from '../../src/home/planVersion';
import { revertPlanUpdate } from '../../src/plan/api';
import { useUpdatePlan } from '../../src/plan/useUpdatePlan';
import { useTheme } from '../../src/theme';
import { Button, Card, Icon, ListItem, Screen, Text, useToast } from '../../src/ui';

const t = en.home.update;

/**
 * "Update my plan": says what it uses and what it changes, one button starts it, the progress shows on the same page, and
 * the result ("what changed and why") replaces it. Each state fades in.
 */
export default function UpdatePlan() {
  const { view, start } = useUpdatePlan();
  const router = useRouter();
  const { spacing } = useTheme();
  const toast = useToast();
  const [reverting, setReverting] = useState(false);
  const [revertFailed, setRevertFailed] = useState(false);

  useEffect(() => {
    if (view.kind === 'needs_upgrade') router.replace('/paywall');
  }, [view.kind, router]);

  const steps =
    view.kind === 'running'
      ? view.progress.steps
      : [{ id: 'calories' as const, state: 'done' as const }, { id: 'exercises' as const, state: view.kind === 'starting' ? ('active' as const) : ('pending' as const) }, { id: 'meals' as const, state: 'pending' as const }];

  const working = view.kind === 'starting' || view.kind === 'running';
  return (
    <Screen
      center={working}
      footer={
        view.kind === 'idle' ? (
          <Button label={t.action} onPress={start} />
        ) : view.kind === 'done' ? (
          <>
            <Button label={t.keep} disabled={reverting} onPress={() => router.replace('/plan')} />
            <Button
              label={t.revert}
              variant="secondary"
              loading={reverting}
              onPress={async () => {
                setReverting(true);
                setRevertFailed(false);
                const ok = await revertPlanUpdate(view.jobIds);
                setReverting(false);
                if (!ok) return setRevertFailed(true);
                notifyPlanChanged(); // the plan screens reload: the new plan is set aside
                toast.show(t.reverted, 'success');
                router.replace('/plan');
              }}
            />
          </>
        ) : view.kind === 'error' ? (
          <Button label={t.back} variant="ghost" onPress={() => router.replace('/plan')} />
        ) : null
      }
    >
      {view.kind === 'idle' || view.kind === 'needs_upgrade' ? (
        <FadeSlideIn direction="up" key="idle">
          <View testID="update-intro" style={{ gap: spacing.lg }}>
            <Text variant="display">{t.pageTitle}</Text>
            <Text tone="muted">{t.pageIntro}</Text>
            <Card style={{ gap: spacing.sm }}>
              <Text variant="heading">{t.usesTitle}</Text>
              {t.uses.map((u) => (
                <View key={u.text} style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
                  <Icon name={u.icon} size={24} tone="accent" />
                  <Text style={{ flex: 1 }}>{u.text}</Text>
                </View>
              ))}
            </Card>
            <Card style={{ gap: spacing.xs }}>
              <Text variant="heading">{t.changesTitle}</Text>
              <Text tone="muted">{t.changesBody}</Text>
            </Card>
          </View>
        </FadeSlideIn>
      ) : view.kind === 'done' ? (
        <FadeSlideIn direction="up" key="done">
          <View testID="update-result" style={{ gap: spacing.lg }}>
            <Text variant="display">{t.doneTitle}</Text>
            <Text tone="muted">{t.doneBody}</Text>
            {view.note ? <Text variant="bodyStrong">{view.note}</Text> : null}
            {view.workout.length === 0 && view.meals.length === 0 ? <Text tone="muted">{t.noChanges}</Text> : null}
            {view.workout.length > 0 ? (
              <Card style={{ gap: spacing.xs }}>
                <Text variant="heading">{t.workoutChanges}</Text>
                {view.workout.map((c, i) => (
                  <ListItem key={`w${i}`} title={`${c.where}: ${c.text}`} subtitle={c.why} />
                ))}
              </Card>
            ) : null}
            {view.meals.length > 0 ? (
              <Card style={{ gap: spacing.xs }}>
                <Text variant="heading">{t.mealChanges}</Text>
                {view.meals.map((c, i) => (
                  <ListItem key={`m${i}`} title={`${c.where}: ${c.text}`} subtitle={c.why} />
                ))}
              </Card>
            ) : null}
            {revertFailed ? <Text tone="danger" accessibilityRole="alert">{t.revertError}</Text> : null}
          </View>
        </FadeSlideIn>
      ) : view.kind === 'error' ? (
        <FadeSlideIn direction="up" key="error">
          <View style={{ gap: spacing.lg }}>
            <Text variant="display">{t.pageTitle}</Text>
            <Text tone="danger" accessibilityRole="alert">{view.reason === 'timeout' ? en.plan.generating.timeout : t.error}</Text>
            <Button label={en.plan.generating.retry} onPress={start} />
          </View>
        </FadeSlideIn>
      ) : (
        <FadeSlideIn direction="up" key="working">
          <View style={{ gap: spacing.lg }}>
            <Text variant="display">{t.title}</Text>
            <GenerationSteps steps={steps} />
          </View>
        </FadeSlideIn>
      )}
    </Screen>
  );
}
