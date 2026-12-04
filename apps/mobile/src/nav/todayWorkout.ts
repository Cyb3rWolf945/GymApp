import type { buildToday } from '@gymapp/shared';

type TodayWorkout = Extract<NonNullable<ReturnType<typeof buildToday>['workout']>, { kind: 'workout' }>;

/** What `useWorkout().start` takes for today's planned workout. */
export const startInput = (workout: TodayWorkout) => ({
  dayName: workout.dayName,
  exercises: workout.exercises.map((e) => ({ slug: e.slug, name: e.name, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds, bodyweight: e.bodyweight })),
});
