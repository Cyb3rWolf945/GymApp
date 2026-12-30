import type { GenerationStepState } from '@gymapp/shared';

// The five steps shown while a plan is built. Only two jobs really run (workouts and meals), so the shopping list and the final
// check finish with them: the screen never claims more progress than the server has made. Pure, so it is unit-tested.

export const BUILD_STEPS = ['calories', 'exercises', 'meals', 'shopping', 'check'] as const;
export type BuildStepId = (typeof BUILD_STEPS)[number];
export interface BuildStep {
  id: BuildStepId;
  state: GenerationStepState;
}

export function buildSteps(exercises: GenerationStepState, meals: GenerationStepState): BuildStep[] {
  const both = exercises === 'done' && meals === 'done';
  const state: Record<BuildStepId, GenerationStepState> = {
    calories: 'done',
    exercises,
    meals,
    shopping: both ? 'done' : meals === 'done' ? 'active' : 'pending',
    check: both ? 'done' : 'pending',
  };
  return BUILD_STEPS.map((id) => ({ id, state: state[id] }));
}

/** 0 to 1: the share of steps done. */
export const buildProgress = (steps: readonly BuildStep[]): number => (steps.length ? steps.filter((s) => s.state === 'done').length / steps.length : 0);

/** Which step the coach is talking about: the first one not done, or the number of steps when all are. */
export const currentStep = (steps: readonly BuildStep[]): number => {
  const i = steps.findIndex((s) => s.state !== 'done');
  return i < 0 ? steps.length : i;
};

/** How long the finished screen stays (the coach cheering) before moving on (ms). None with reduced motion. */
export const readyPauseMs = (reduced: boolean): number => (reduced ? 0 : 1200);
