import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { FIXED_NOW, button, shown, signedInWithPlan, logSetButton } from '../support/app';

const x = en.exercise;

const openTab = (page: import('@playwright/test').Page, name: string) => page.getByRole('tab', { name, exact: true }).filter({ visible: true }).first().click();

const openFromPlan = async (page: import('@playwright/test').Page, name: RegExp) => {
  // The Plan tab is a week agenda now; the exercises are under Today's "See exercises" list.
  await page.goto('/');
  await button(page, en.home.showExercises).filter({ visible: true }).first().click();
  await page.getByRole('button', { name }).filter({ visible: true }).first().click();
};

test('exercise screen: steps, muscles, and your own history', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = FIXED_NOW;

  await openFromPlan(page, /Barbell bench press/);
  await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);

  await expect(shown(page, 'Barbell bench press')).toBeVisible();
  await expect(shown(page, x.equipment('barbell'))).toBeVisible();
  // Steps come from the catalog text; the app numbers them.
  await expect(shown(page, 'Lie on the bench with your eyes under the bar.')).toBeVisible();
  await expect(shown(page, 'Press it back up.')).toBeVisible();
  // Muscles worked: a little body and their names.
  await openTab(page, x.tabs.muscles);
  await expect(page.getByRole('img', { name: /^Muscle map: Pectoralis major worked most/ }).filter({ visible: true })).toBeVisible();
  await expect(shown(page, x.muscles)).toBeVisible();
  await expect(shown(page, `${x.primary}: Pectoralis major`)).toBeVisible();
  await expect(shown(page, `${x.secondary}: Triceps brachii, Deltoid anterior`)).toBeVisible();
  // History: three workouts of bench, the best set, a best one-rep max and the trend.
  await openTab(page, x.tabs.history);
  await expect(page.getByText(/^Best: [\d.]+ kg × \d+ on /).filter({ visible: true })).toBeVisible();
  await expect(shown(page, x.history)).toBeVisible();
  await expect(page.getByText(/^Best estimated one-rep max: [\d.]+ kg$/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: /Line chart of your estimated one-rep max for Barbell bench press over 3 workouts/ })).toBeVisible();
  await expect(shown(page, x.sessionLine(75, 10))).toBeVisible();

  expect(backend.functionCalls.filter((c) => c !== 'track-event')).toEqual([]);
});

test('exercise screen: nothing breaks without steps, media or history', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signedInWithPlan(page);

  // This catalog row has no instructions and a media link that fails to load; no sets logged yet.
  await openFromPlan(page, /Standing barbell overhead press/);
  await expect(page).toHaveURL(/\/exercise\/standing-barbell-overhead-press/);
  await expect(shown(page, x.noSteps)).toBeVisible();
  await openTab(page, x.tabs.history);
  await expect(shown(page, x.historyEmpty)).toBeVisible();
  await expect(page.getByRole('img', { name: x.media('Standing barbell overhead press') })).toHaveCount(0);
  expect(errors).toEqual([]);

  // A slug that is not in the catalog.
  await page.goto('/exercise/does-not-exist');
  await expect(shown(page, x.missing)).toBeVisible();
});

test('"Swap exercise" on the exercise screen records the swap without any AI call, then goes back', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.rpc = { swap_candidates: [{ slug: 'dumbbell-bench-press', name: 'Dumbbell bench press', equipment: 'dumbbells', level: 'beginner' }] };

  await openFromPlan(page, /Barbell bench press/);
  await button(page, x.swapShort).click();
  await button(page, en.home.swap.pick('Dumbbell bench press')).click();

  await expect.poll(() => backend.writesTo('/plan_swaps').length).toBeGreaterThan(0);
  const body = backend.writesTo('/plan_swaps').at(-1)!.body as { from_slug: string; to_slug: string; day_index: number };
  expect(body).toMatchObject({ from_slug: 'barbell-bench-press', to_slug: 'dumbbell-bench-press', day_index: 0 });
  expect(backend.functionCalls.filter((c) => c !== 'track-event')).toEqual([]);
  await expect(page).toHaveURL(/\/$/);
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
  await expect(logSetButton(page)).toBeVisible();
  await button(page, en.workout.info).click();
  await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);
  await page.getByTestId('nav-back').filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/workout/);
  await expect(logSetButton(page)).toBeVisible();
  expect(backend.writesTo('/workout_sessions').every((w) => !(w.body as { finished_at?: string | null }).finished_at)).toBe(true);
});

test('the demo shows a picture for each step; steps, segments and play stay in step; saving works', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false }); // the demo plays on the real clock
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/exercise/barbell-bench-press');
  const demo = page.getByTestId('demo-card').filter({ visible: true });
  await expect(demo.getByRole('img', { name: /^Barbell bench press, step 1 of 3: Lie on the bench/ })).toBeVisible();
  await expect(demo).toContainText(x.demo.step(1, x.demo.phases.setup));
  await demo.getByRole('button', { name: x.demo.showStep(3) }).click();
  await expect(demo.getByRole('img', { name: /step 3 of 3/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lower the bar to your chest.', exact: true }).filter({ visible: true }).click();
  await expect(demo.getByRole('img', { name: /step 2 of 3/ })).toBeVisible();
  await demo.getByRole('button', { name: x.demo.play }).click();
  await expect(demo.getByRole('img', { name: /step 3 of 3/ })).toBeVisible();
  await demo.getByRole('button', { name: x.demo.pause }).click();

  const save = page.getByRole('switch', { name: x.save }).filter({ visible: true });
  await expect(save).toHaveAttribute('aria-checked', 'false');
  await save.click();
  await expect(save).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => (backend.state.profile?.onboarding as { savedExercises?: string[] }).savedExercises).toEqual(['barbell-bench-press']);
});

test('with reduced motion the demo stays still, and Start sets opens the workout', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/exercise/barbell-bench-press');
  const demo = page.getByTestId('demo-card').filter({ visible: true });
  await expect(demo).toBeVisible();
  await expect(demo.getByRole('button', { name: x.demo.play })).toHaveCount(0);
  await button(page, x.startSets).click();
  await expect(page).toHaveURL(/\/workout/);
});

test('change the sets and reps of an exercise: Plan and the exercise screen show it, Undo puts it back', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await openFromPlan(page, /Barbell bench press/);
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

  // Today's exercise list now shows the new numbers, and Undo removes the edit.
  await page.goto('/');
  await button(page, en.home.showExercises).filter({ visible: true }).first().click();
  await expect(page.getByText(/^4 × /).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: /Barbell bench press/ }).filter({ visible: true }).first().click();
  await card.getByRole('button', { name: `Increase ${x.edit.sets}` }).click();
  await save.click();
  await page.getByRole('button', { name: x.edit.undo }).filter({ visible: true }).first().click();
  await expect.poll(() => backend.state.exerciseEdits.length).toBe(1); // the second edit was undone, the first stays
});
