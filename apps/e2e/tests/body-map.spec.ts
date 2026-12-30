import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

// #211: the 2D map is gone. Progress shows the 3D body (or, without 3D, a list of muscles) and the "Muscles this week" list.
const p = en.home.progress;
type Page = import('@playwright/test').Page;

async function progress(page: Page) {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  await page.goto('/progress');
  await expect(page.getByTestId('body-hero').filter({ visible: true }).first()).toBeVisible();
  return backend;
}

const weekly = (page: Page) => page.getByTestId('weekly-map').filter({ visible: true }).first();

test('there is no 2D map anywhere on Progress', async ({ page }) => {
  await progress(page);
  await expect(page.locator('svg[aria-label^="Muscle map"]')).toHaveCount(0);
});

test('Muscles this week is a list of the trained muscles with their sets, and a row opens the details', async ({ page }) => {
  await progress(page);
  const rows = weekly(page).getByRole('button').filter({ hasText: /sets?$/ });
  expect(await rows.count()).toBeGreaterThan(0);
  await weekly(page).getByRole('button', { name: /^Pectoralis major/ }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Pectoralis major' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(p.detail.setsWeek);
  await expect(sheet).toContainText(p.detail.top);
  await sheet.getByTestId('top-exercise').first().getByRole('button').first().click();
  await expect(page).toHaveURL(/\/exercise\//);
});

test('the key shows the bands, and 30 days is a weekly average', async ({ page }) => {
  await progress(page);
  const legend = page.getByTestId('heat-legend').filter({ visible: true }).first();
  await expect(legend).toContainText(p.legendTitle);
  for (const label of ['0', '1–4', '5–9', '10–20', '20+']) await expect(legend).toContainText(label);
  await page.getByRole('radio', { name: p.period30, exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText(p.mapTitle30, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('radio', { name: p.period7, exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText(p.mapTitle, { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test('the exercise page lists the muscles it works, on a small flat body', async ({ page }) => {
  await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/exercise/barbell-bench-press');
  await page.getByRole('radio', { name: en.exercise.tabs.muscles, exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText(en.exercise.muscles, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/^Primary: /).filter({ visible: true }).first()).toBeVisible();
  await expect(page.locator('svg[aria-label^="Muscle map"]')).toHaveCount(1);
});
