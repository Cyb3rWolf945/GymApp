import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan, start, logSetButton } from '../support/app';

// iOS look 3/4 follow-up: numbers are picked on wheels. Sliders in the quiz became wheels; the workout steppers keep − / + and
// open a wheel when the number is tapped.
const o = en.onboarding.steps;

test('workout: tapping the weight opens a wheel; the arrow keys change it and Done keeps it', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, en.home.startWorkout).click();
  await expect(page).toHaveURL(/\/workout/);
  const log = logSetButton(page);
  await expect(log).toBeDisabled(); // no weight yet

  await page.getByRole('button', { name: en.common.wheel.choose(en.workout.weight), exact: true }).click();
  const wheel = page.getByLabel(new RegExp(`^${en.workout.weight} `)).filter({ visible: true });
  await expect(wheel).toHaveCount(1);
  await page.waitForTimeout(250); // the sheet moves focus to itself just after it opens
  await wheel.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(wheel).toHaveAttribute('aria-label', `${en.workout.weight} 5 kg`);
  await page.getByRole('button', { name: en.common.wheel.done, exact: true }).click();

  await expect(page.getByRole('button', { name: en.common.wheel.choose(en.workout.weight), exact: true })).toContainText('5 kg');
  await expect(log).toBeEnabled();
  // The − / + buttons still nudge the same value.
  await button(page, 'Increase Weight').click();
  await expect(page.getByRole('button', { name: en.common.wheel.choose(en.workout.weight), exact: true })).toContainText('7.5 kg');
});

test('quiz: age, height and weight are wheels, not sliders', async ({ page }) => {
  await start(page);
  await page.goto('/onboarding/basics');
  await button(page, en.tracking.reject).click();
  for (const label of [o.basics.age, o.basics.height, o.basics.weight]) {
    const wheel = page.getByLabel(new RegExp(`^${label} `)).filter({ visible: true });
    await expect(wheel).toHaveCount(1);
    await expect(wheel).toHaveAttribute('role', 'slider');
  }
  const age = page.getByLabel(new RegExp(`^${o.basics.age} `)).filter({ visible: true });
  const before = await age.getAttribute('aria-label');
  await age.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => age.getAttribute('aria-label')).not.toBe(before);
});
