import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

const p = en.home.progress;
const h = p.hero;

test('Progress opens the body in its own screen from the body card, and no body is shown inline', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = new Date();
  await page.goto('/progress');
  await expect(page.getByTestId('body-hero')).toHaveCount(0);
  await page.getByTestId('body-card').filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/body$/);
  await expect(page.getByText(p.bodyCard.title, { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test('the body screen is the mockup: Now/Goal, This week, legend and the three sliders', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = new Date();
  await page.goto('/progress');
  await page.getByTestId('body-card').filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/body$/);

  await expect(page.getByRole('radio', { name: h.now, exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: h.heat.push, exact: true })).toBeChecked();
  for (const label of [h.weight, h.fat, h.muscle]) await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  await expect(page.getByText(h.workedLot, { exact: true })).toBeVisible();
  await expect(page.getByText(h.workedSome, { exact: true })).toBeVisible();

  // Goal swaps the figure and its values, like the prototype.
  await page.getByRole('radio', { name: h.goal, exact: true }).click();
  await expect(page.getByRole('radio', { name: h.goal, exact: true })).toBeChecked();
  await expect(page.getByText(/^Goal · Front view$/)).toBeVisible();
  await page.getByRole('radio', { name: h.heat.legs, exact: true }).click();
  await expect(page.getByRole('radio', { name: h.heat.legs, exact: true })).toBeChecked();
});
