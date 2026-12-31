import { expect, type Page, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, logSetButton, shown, signedInWithPlan } from '../support/app';

// #357: the coach reacts to every set; "Workout done" answers to how it felt, with tiles and an effort meter.
const say = en.coach.reactions.friendly;
const t = en.workout.summary;
const line = (page: Page) => page.getByTestId('coach-line').filter({ visible: true });

test('the coach talks before and after a set, and gives a form tip on a tap', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, en.home.startWorkout).click();
  for (let k = 0; k < 4; k++) await button(page, 'Increase Weight').click(); // 10 kg
  await expect(line(page)).toHaveText(say.before(1, 10, 0));
  await expect(logSetButton(page)).toHaveAccessibleName(/^Log set 1 · 10 kg × \d+$/);
  await logSetButton(page).click();
  await expect(line(page)).toHaveText(say.tooEasy(10)); // the pre-filled 10 reps
  const before = await line(page).textContent();
  await button(page, en.workout.tipFor('Kett')).click();
  await expect(line(page)).not.toHaveText(before!);
  await button(page, 'Increase Weight').click(); // a change takes the bubble back to the numbers
  await expect(line(page)).toHaveText(say.before(2, 12.5, 0));
});

test('Workout done: the bubble reacts to each answer, the meter follows, and Done sends it', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  // A one-set workout reaches the summary after one logged set, like the mockup's single completed set.
  const job = (backend.state.jobs as { kind: string; result: { plan: { days: { exercises: { sets: number }[] }[] } } }[]).find((j) => j.kind === 'workout_plan')!;
  const plan = structuredClone(job.result.plan);
  plan.days = [{ ...plan.days[0], exercises: [{ ...plan.days[0].exercises[0], sets: 1 }] }];
  job.result = { ...job.result, plan };
  await page.reload();
  await button(page, en.home.startWorkout).click();
  await button(page, 'Increase Weight').click();
  await logSetButton(page).click();
  await button(page, en.workout.finish).first().click();
  await expect(page).toHaveURL(/\/workout-summary/);
  const bubble = page.getByTestId('done-bubble');
  await expect(bubble).toContainText(t.tellMe);
  await expect(page.getByLabel(new RegExp(`^${t.tiles.sets}: 1/\\d+$`))).toBeVisible();
  for (const [index, value, score] of [[4, 5, 5], [3, 4, 6], [2, 3, 8], [1, 2, 9]]) {
    await page.getByRole('checkbox', { name: t.ratings[index], exact: true }).click();
    await expect(bubble).toContainText(en.coach.feelLines[value]);
    await expect(page.getByTestId('effort-meter')).toHaveAttribute('aria-valuenow', String(score));
  }
  await button(page, t.done).click();
  await expect(page).not.toHaveURL(/workout-summary/);
  expect(backend.functionCalls).toContain('workout-feedback');
  await expect(shown(page, t.thanks)).toBeVisible();
});
