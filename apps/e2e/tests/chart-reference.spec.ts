import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

// #316: the weight chart draws the goal weight from the profile as a dashed line; the lift chart has none.
const p = en.home.progress;

async function progress(page: Page, onboarding: Record<string, unknown> | null) {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  if (onboarding) backend.state.profile = { user_id: '00000000-0000-4000-8000-0000000000e2', onboarding };
  await page.goto('/progress');
  await expect(page.getByText(p.weightTitle, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: /Line chart of your 7-day average weight/ }).filter({ visible: true }).first()).toBeVisible();
}
const dashed = (page: Page) => page.locator('svg line[stroke-dasharray="6 5"]');

test('a goal weight in the profile shows as a dashed line with its label on the weight chart only', async ({ page }) => {
  await progress(page, { targetWeightKg: 70 });
  await expect(page.getByText(p.goalLabel(70), { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(dashed(page)).toHaveCount(1); // the lift chart has no reference
  const line = (await dashed(page).first().boundingBox())!;
  const chart = (await page.getByRole('img', { name: /Line chart of your 7-day average weight/ }).filter({ visible: true }).first().boundingBox())!;
  expect(line.y).toBeGreaterThanOrEqual(chart.y - 1);
  expect(line.y).toBeLessThanOrEqual(chart.y + chart.height + 1);
});

test('without a goal there is no reference line', async ({ page }) => {
  await progress(page, null);
  await expect(page.getByText(/^Goal \d/)).toHaveCount(0);
  await expect(dashed(page)).toHaveCount(0);
});
