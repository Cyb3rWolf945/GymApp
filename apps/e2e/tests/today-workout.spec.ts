import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan, logSetButton } from '../support/app';

test('Today leads with a hero card for the workout, and Start still starts it', async ({ page }) => {
  await signedInWithPlan(page);
  const hero = page.getByTestId('workout-hero').filter({ visible: true });
  await expect(hero).toHaveCount(1);
  await expect(hero.getByRole('button', { name: en.home.startWorkout, exact: true })).toBeVisible();
  // Its exercise rows open below the button, big enough to tap.
  await hero.getByRole('button', { name: en.home.showExercises, exact: true }).click();
  const row = hero.getByRole('button', { name: /Barbell bench press/ }).first();
  await expect(row).toBeVisible();
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(56);
  await hero.getByRole('button', { name: en.home.startWorkout, exact: true }).click();
  await expect(page).toHaveURL(/\/workout/);
});

test('after a set, the rest timer is the compact bar with +30 s and Skip; skipping removes it', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, en.home.startWorkout).click();
  await expect(shown(page, 'Barbell bench press', false)).toBeVisible();
  await expect(page.getByTestId('rest-bar')).toHaveCount(0); // nothing to rest from yet
  await button(page, 'Increase Weight').click(); // a set needs a weight first
  await logSetButton(page).click();
  const bar = page.getByTestId('rest-bar');
  await expect(bar).toBeVisible();
  const time = bar.getByText(/^\d+:\d{2}$/);
  await expect(time).toBeVisible();
  const before = await time.textContent();
  await button(page, en.workout.restMore).click();
  await expect.poll(async () => (await time.textContent()) !== before).toBe(true);
  await button(page, en.workout.skipRest).click();
  await expect(bar).toHaveCount(0);
});

test('the log button is disabled with a hint until a weight is set', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, en.home.startWorkout).click();
  await expect(page).toHaveURL(/\/workout/);
  const log = logSetButton(page);
  await expect(log).toBeDisabled();
  await expect(shown(page, en.workout.setWeightHint)).toBeVisible();
  await button(page, 'Increase Weight').click();
  await expect(log).toBeEnabled();
  await expect(shown(page, en.workout.setWeightHint)).toHaveCount(0);
});

test('on a phone the done-set check undoes the last set, and the Logged panel is wide only', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone layout: wide screens show the Logged panel by design');
  await signedInWithPlan(page);
  await button(page, en.home.startWorkout).click();
  await expect(page).toHaveURL(/\/workout/);
  await button(page, 'Increase Weight').click();
  await logSetButton(page).click();
  await expect(page.getByTestId('logged-card')).toHaveCount(0);
  await button(page, en.workout.undo).filter({ visible: true }).first().click();
  await expect(page.getByTestId('rest-bar')).toHaveCount(0);
});
