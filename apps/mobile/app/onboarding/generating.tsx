import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { isComplete } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { en } from '../../src/copy/en';
import { FadeSlideIn } from '../../src/motion';
import { ACCOUNT_MODAL_DELAY_MS } from '../../src/onboarding/accountModal';
import { useAccountModal } from '../../src/onboarding/AccountModalProvider';
import { useOnboarding } from '../../src/onboarding/OnboardingProvider';
import { BuildingPlan } from '../../src/plan/BuildingPlan';
import { buildSteps } from '../../src/plan/buildSteps';
import { usePlanNumbers } from '../../src/plan/usePlanNumbers';
import { Button, Screen } from '../../src/ui';

const t = en.plan.generating;

/**
 * Screen 14, before the account exists: the calorie calc runs right here and the checklist shows the plan being built.
 * After a short moment the coach cheers and the account sheet opens over it (the plan needs an account; step 2 offers the plans).
 * Answers stay in the onboarding store, so nothing is re-entered; once signed in, the signed-in generation flow takes over.
 */
export default function GeneratingSignedOut() {
  const { hydrated, answers } = useOnboarding();
  const { session } = useAuth();
  const { state: modal, dispatch } = useAccountModal();
  const numbers = usePlanNumbers(answers);

  // Let people see the calories step first, then open the modal.
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => dispatch('delay_passed'), ACCOUNT_MODAL_DELAY_MS);
    return () => clearTimeout(id);
  }, [hydrated, dispatch]);

  if (!hydrated) return null;
  // The account now exists (made in the modal): on to the signed-in flow, which saves the answers and builds the plan.
  // The modal lives above this screen and stays open on step 2.
  if (session) return <Redirect href="/generating" />;
  if (!isComplete(answers)) return <Redirect href="/onboarding" />;

  return (
    <Screen framed footer={modal === 'closed_account' ? <Button label={t.accountCta} onPress={() => dispatch('reopen')} /> : null}>
      {/* Arrives with a fade, as if the last question dissolves into the plan being built. */}
      <FadeSlideIn>
        <BuildingPlan steps={buildSteps('pending', 'pending')} cheer={modal === 'waiting' ? null : t.say.numbersIn} numbers={numbers} style={answers.coachStyle} />
      </FadeSlideIn>
      {/* The account / plan sheet itself lives in AccountModalProvider (above the sign-in route guard). */}
    </Screen>
  );
}
