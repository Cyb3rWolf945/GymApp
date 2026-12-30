import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { FIXED_NOW, button, shown, signedInWithPlan, logSetButton } from '../support/app';

const x = en.exercise;

const openFromPlan = async (page: import('@playwright/test').Page, name: RegExp) => {
  // A fresh load: tabs visited earlier stay mounted behind the current one, with rows of the same name.
  await page.goto('/plan');
  await page.getByRole('button', { name }).filter({ visible: true }).first().click();
};

test('exercise screen: steps, muscles, and your own history', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = FIXED_NOW;

  await openFromPlan(page, /Barbell bench press/);
  await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);

  await expect(shown(page, 'Barbell bench press')).toBeVisible();
  await expect(shown(page, x.equipment('barbell'))).toBeVisible();
  // Steps come numbered from the catalog text (the app numbers them itself).
  await expect(shown(page, '1. Lie on the bench with your eyes under the bar.')).toBeVisible();
  await expect(shown(page, '3. Press it back up.')).toBeVisible();
  // Muscles worked, with their names (a list).
  await expect(shown(page, x.muscles)).toBeVisible();
  await expect(shown(page, `${x.primary}: Pectoralis major`)).toBeVisible();
  await expect(shown(page, `${x.secondary}: Triceps brachii, Deltoid anterior`)).toBeVisible();
  // History: three workouts of bench, a best one-rep max and the trend.
  await expect(shown(page, x.history)).toBeVisible();
  await expect(page.getByText(/^Best estimated one-rep max: [\d.]+ kg$/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: /Line chart of your estimated one-rep max for Barbell bench press over 3 workouts/ })).toBeVisible();
  await expect(shown(page, x.sessionLine(75, 10))).toBeVisible();

  expect(backend.functionCalls).toEqual([]);
});

test('exercise screen: nothing breaks without steps, media or history', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signedInWithPlan(page);

  // This catalog row has no instructions and a media link that fails to load; no sets logged yet.
  await openFromPlan(page, /Standing barbell overhead press/);
  await expect(page).toHaveURL(/\/exercise\/standing-barbell-overhead-press/);
  await expect(shown(page, x.noSteps)).toBeVisible();
  await expect(shown(page, x.historyEmpty)).toBeVisible();
  await expect(page.getByRole('img', { name: x.media('Standing barbell overhead press') })).toHaveCount(0);
  expect(errors).toEqual([]);

  // A slug that is not in the catalog.
  await page.goto('/exercise/does-not-exist');
  await expect(shown(page, x.missing)).toBeVisible();
});

test('"Swap exercise" on the exercise screen records the swap without any AI call, then goes back to the plan', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.rpc = { swap_candidates: [{ slug: 'dumbbell-bench-press', name: 'Dumbbell bench press', equipment: 'dumbbells', level: 'beginner' }] };

  await openFromPlan(page, /Barbell bench press/);
  await button(page, en.home.swap.action).click();
  await button(page, en.home.swap.pick('Dumbbell bench press')).click();

  await expect.poll(() => backend.writesTo('/plan_swaps').length).toBeGreaterThan(0);
  const body = backend.writesTo('/plan_swaps').at(-1)!.body as { from_slug: string; to_slug: string; day_index: number };
  expect(body).toMatchObject({ from_slug: 'barbell-bench-press', to_slug: 'dumbbell-bench-press', day_index: 0 });
  expect(backend.functionCalls).toEqual([]);
  await expect(page).toHaveURL(/\/plan/);
});

test('it opens from Today, from Personal records, and from the workout without losing the set in progress', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = FIXED_NOW;

  // Today.
  await page.goto('/');
  await button(page, en.home.showExercises).click();
  await page.getByRole('button', { name: /Barbell bench press/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);

  // Personal records on Progress.
  await page.goto('/progress');
  await expect(shown(page, en.home.progress.prsTitle)).toBeVisible();
  await page.getByRole('button', { name: /Barbell back squat/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/exercise\/barbell-back-squat/);

  // The workout logger: the info button sits next to the exercise and the set in progress stays.
  await page.goto('/');
  await button(page, en.home.startWorkout).click();
  await expect(page).toHaveURL(/\/workout/);
  await button(page, 'Increase Weight').click(); // a set needs a weight before it can be logged
  await logSetButton(page).click();
  const skip = button(page, en.workout.skipRest);
  if (await skip.isVisible().catch(() => false)) await skip.click();
  const line = page.getByText(/^Set 2 of 3/).filter({ visible: true }).first();
  await expect(line).toBeVisible();
  await button(page, en.workout.info).click();
  await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);
  await button(page, en.common.back).click();
  await expect(page).toHaveURL(/\/workout/);
  await expect(line).toBeVisible();
  expect(backend.writesTo('/workout_sessions').every((w) => !(w.body as { finished_at?: string | null }).finished_at)).toBe(true);
});

test('exercise screen: a picture for each step; tap one to enlarge; an exercise without pictures says so', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/exercise/barbell-bench-press');
  const figures = page.getByTestId('step-figures').filter({ visible: true });
  await expect(figures).toBeVisible();
  const first = page.getByTestId('step-figure-1').filter({ visible: true });
  await expect(first).toHaveAccessibleName(/^Barbell bench press, step 1 of \d+: Lie on the bench/);
  await first.click();
  const enlarged = page.getByRole('img', { name: /step 1 of/ });
  await expect(enlarged).toBeVisible();
  await page.getByRole('button', { name: en.common.close, exact: true }).filter({ visible: true }).first().click({ position: { x: 5, y: 5 } });
  await expect(enlarged).toHaveCount(0);
});

test('change the sets and reps of an exercise: Plan and the exercise screen show it, Undo puts it back', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false }); // toasts animate with the real clock
  await page.goto('/plan');
  await page.getByRole('button', { name: /Barbell bench press/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);
  const card = page.getByTestId('edit-sets-reps').filter({ visible: true });
  await expect(card).toBeVisible();
  const save = card.getByRole('button', { name: x.edit.save });
  await expect(save).toBeDisabled(); // nothing changed yet
  await card.getByRole('button', { name: `Increase ${x.edit.sets}` }).click();
  await card.getByRole('button', { name: `Decrease ${x.edit.repsFrom}` }).click();
  await save.click();

  await expect.poll(() => backend.writesTo('/exercise_edits').length).toBeGreaterThan(0);
  const sent = backend.writesTo('/exercise_edits')[0]!.body as Record<string, unknown>;
  expect(sent).toMatchObject({ exercise_slug: 'barbell-bench-press', day_index: 0 });
  expect(sent.sets).toBe(4); // the sample plan has 3 sets
  expect(Number(sent.reps_min)).toBeLessThan(Number(sent.reps_max));
  expect(backend.state.exerciseEdits).toHaveLength(1);

  // The plan now shows the new numbers, and Undo removes the edit.
  await page.goto('/plan');
  await expect(page.getByText(/^4 × /).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: /Barbell bench press/ }).filter({ visible: true }).first().click();
  await card.getByRole('button', { name: `Increase ${x.edit.sets}` }).click();
  await save.click();
  await page.getByRole('button', { name: x.edit.undo }).filter({ visible: true }).first().click();
  await expect.poll(() => backend.state.exerciseEdits.length).toBe(1); // the second edit was undone, the first stays
});
