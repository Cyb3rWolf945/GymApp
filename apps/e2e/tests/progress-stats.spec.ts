import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

// #282: Progress opens with a period switch and four stat tiles.
const p = en.home.progress;

test('Progress: the period switch and the stat tiles', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/progress');
  const seven = page.getByRole('radio', { name: p.period7, exact: true }).filter({ visible: true }).first();
  const thirty = page.getByRole('radio', { name: p.period30, exact: true }).filter({ visible: true }).first();
  await expect(seven).toBeVisible();
  await expect(seven).toHaveAttribute('aria-checked', 'true');
  for (const label of [p.statWorkouts, p.statVolume, p.statRecords, p.statWeight]) await expect(shown(page, label)).toBeVisible();
  await thirty.click();
  await expect(thirty).toHaveAttribute('aria-checked', 'true');
  await expect(seven).toHaveAttribute('aria-checked', 'false');
});
