import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, chip, placeCard, shown, start } from '../support/app';

// #353: the quiz with the coach: the welcome mascot, picking a coach, the body that follows the answers and Where you train.
const o = en.onboarding.steps;

test('welcome: tapping the mascot cycles its lines, and the next step is the coach pick', async ({ page }) => {
  await start(page);
  await page.goto('/onboarding/welcome');
  await button(page, en.tracking.reject).click();
  await expect(shown(page, en.onboarding.welcomeHi[0])).toBeVisible();
  await button(page, en.onboarding.welcomeSay).click();
  await expect(shown(page, en.onboarding.welcomeHi[1])).toBeVisible();

  await button(page, o.welcome.cta).click();
  await expect(page).toHaveURL(/\/onboarding\/coachStyle/);
  await page.getByRole('radio', { name: `${en.coach.mascots.blaze.name}, ${en.coach.styles.hype.label}` }).click();
  await button(page, en.coach.pick(en.coach.mascots.blaze.name)).click();
  // The picked mascot asks the next question, and reacts to the answer.
  await expect(page).toHaveURL(/\/onboarding\/goal/);
  await expect(page.getByTestId('mascot-blaze-happy').filter({ visible: true }).first()).toBeVisible();
  await chip(page, o.goal.options.bulk).click();
  await expect(shown(page, en.onboarding.reactions.goal.bulk)).toBeVisible();
  await expect(page.getByTestId('mascot-blaze-cheer').filter({ visible: true }).first()).toBeVisible();
});

test('about you: the body follows the weight and sex', async ({ page }) => {
  await start(page);
  await page.goto('/onboarding/basics');
  await button(page, en.tracking.reject).click();
  const figure = () => page.getByTestId(/^body-figure-/).filter({ visible: true }).first().getAttribute('data-testid');
  const before = await figure();
  await chip(page, o.basics.sex.female).click();
  await expect.poll(figure).not.toBe(before);
});

test('where you train: the count follows the place and the equipment', async ({ page }) => {
  await start(page);
  await page.goto('/onboarding/equipment');
  await button(page, en.tracking.reject).click();
  const count = page.getByTestId('exercise-count').filter({ visible: true }).first();
  await placeCard(page, 'full').click();
  await expect(count).toContainText('150');
  await placeCard(page, 'none').click();
  await expect(count).toContainText('41');
  await placeCard(page, 'home').click();
  await chip(page, o.equipment.equipment.dumbbells).click();
  await expect(count).toContainText('72');
});
