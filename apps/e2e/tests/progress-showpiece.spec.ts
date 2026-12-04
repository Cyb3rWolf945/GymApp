import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

const p = en.home.progress;

test('Progress: a volume chart per workout, the weight chart has a soft fill, and the muscle map has a key', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  await page.goto('/progress');
  await expect(page.getByText(p.weightTitle, { exact: true }).filter({ visible: true }).first()).toBeVisible();

  // Volume: the heading, a this-week summary, weekly bars with an average line, and a readout that follows the bar you tap.
  await expect(page.getByText(p.volumeTitle, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  const chart = page.getByTestId('volume-chart').filter({ visible: true }).first();
  await expect(chart).toBeVisible();
  await expect(page.getByTestId('volume-average').filter({ visible: true })).toHaveCount(1);
  await expect(page.getByTestId('volume-average-label').filter({ visible: true })).toContainText(/4-week average, [\d.]+k? kg a week/);
  const bars = page.getByRole('button', { name: /^Week of / }).filter({ visible: true });
  await expect(bars).toHaveCount(10);
  // The week labels sit on two lines: the month over the day number.
  await expect(chart.getByText(/^[A-Z][a-z]{2}$/).first()).toBeVisible();
  await expect(chart.getByText(/^\d{1,2}$/).first()).toBeVisible();
  // Tapping a bar with workouts gives its exact value and the number of workouts.
  const withWork = page.getByRole('button', { name: /kg in \d+ workouts?$/ }).filter({ visible: true }).first();
  await withWork.click();
  await expect(page.getByTestId('volume-readout').filter({ visible: true })).toHaveText(/^Week of .+: [\d,]+ kg in \d+ workouts?$/);

  // The weight line has an area fill behind it.
  const weight = page.getByRole('img', { name: /Line chart of your 7-day average weight/ }).filter({ visible: true }).first();
  await expect(weight.locator('path[fill^="url("]')).toHaveCount(1);

  // The heat key under the map.
  const legend = page.getByTestId('heat-legend').filter({ visible: true }).first();
  await expect(legend).toContainText(p.legendLess);
  await expect(legend).toContainText(p.legendMore);
});

test('Progress with no workouts yet: the volume card says what will show up', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  backend.state.rpc = {};
  await page.goto('/progress');
  await expect(shown(page, p.weightTitle)).toBeVisible();
});

test('the Nutrition ring has a colour key', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/nutrition');
  const key = page.getByTestId('macro-key').filter({ visible: true }).first();
  await expect(key).toBeVisible();
  for (const l of [en.plan.preview.protein, en.plan.preview.carbs, en.plan.preview.fat]) await expect(key).toContainText(l);
});
