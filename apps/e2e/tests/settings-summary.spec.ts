import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #283: Settings opens with four summary tiles, and its links are grouped rows.
const s = en.home.summary;

test('Settings: the summary tiles and the grouped link rows', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/settings');
  for (const label of [s.workouts, s.average, s.plan, s.subscription]) await expect(shown(page, label)).toBeVisible();
  await expect(shown(page, s.pro)).toBeVisible(); // the fake backend grants Pro
  await button(page, en.home.profile.link).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/profile/);
});
