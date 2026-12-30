import { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { en } from '../../src/copy/en';
import { useCoachStyle } from '../../src/coach/useCoachStyle';
import { useFeedback, useReducedMotion } from '../../src/motion';
import { useOnboarding } from '../../src/onboarding/OnboardingProvider';
import { BuildingPlan } from '../../src/plan/BuildingPlan';
import { buildSteps, readyPauseMs } from '../../src/plan/buildSteps';
import { useGeneration } from '../../src/plan/useGeneration';
import { usePlanNumbers } from '../../src/plan/usePlanNumbers';
import { useTheme } from '../../src/theme';
import { Button, Screen, Text } from '../../src/ui';

const t = en.plan.generating;

/** Screen 14: starts the plan jobs and shows real progress until both are done. */
export default function Generating() {
  const { view, retry } = useGeneration();
  const router = useRouter();
  const feedback = useFeedback();
  const { spacing } = useTheme();

  const reduced = useReducedMotion();
  const { answers } = useOnboarding();
  const coach = useCoachStyle();
  const numbers = usePlanNumbers(answers);
  useEffect(() => {
    if (view.kind === 'needs_trial') router.replace('/paywall');
    if (view.kind !== 'done') return;
    feedback('plan_ready'); // the success tap on a phone; the coach cheers for a moment, then the preview
    const id = setTimeout(() => router.replace('/preview'), readyPauseMs(reduced));
    return () => clearTimeout(id);
  }, [view.kind, router, feedback, reduced]);

  const real = view.kind === 'running' ? view.progress.steps : null;
  const jobState = (id: 'exercises' | 'meals') => (view.kind === 'done' ? 'done' : (real?.find((s) => s.id === id)?.state ?? (view.kind === 'starting' && id === 'exercises' ? 'active' : 'pending')));
  const steps = buildSteps(jobState('exercises'), jobState('meals'));

  const needsAnswers = view.kind === 'error' && view.reason === 'incomplete';
  const error =
    view.kind === 'error' && !needsAnswers
      ? view.reason === 'timeout'
        ? t.timeout
        : view.reason === 'profile'
          ? en.onboarding.errors.saveProfile
          : en.errors.generatePlan
      : null;

  return (
    <Screen framed center={needsAnswers || Boolean(error)}>
      {needsAnswers || error ? <Text variant="display">{t.title}</Text> : null}
      {needsAnswers ? (
        <View style={{ gap: spacing.lg }}>
          <Text accessibilityRole="alert">{t.needsAnswers}</Text>
          <Button label={en.common.continue} onPress={() => router.replace('/onboarding')} />
        </View>
      ) : error ? (
        <View style={{ gap: spacing.lg }}>
          <Text tone="danger" accessibilityRole="alert">{error}</Text>
          <Button label={t.retry} onPress={retry} />
        </View>
      ) : (
        <BuildingPlan steps={steps} ready={view.kind === 'done'} numbers={numbers} style={coach.style} />
      )}
    </Screen>
  );
}
