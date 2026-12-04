import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

// #282: Today shows the week as round chips and the calories as a ring with calories eaten and left. The pinned clock is a Monday.
test('Today: the week chips mark today and the training days; the ring shows calories eaten and left', async ({ page }) => {
  await signedInWithPlan(page);
  await expect(shown(page, en.home.week.title)).toBeVisible();
  // Sample plan trains Monday and Thursday; nothing is finished yet.
  await expect(page.getByLabel(`Monday: ${en.home.week.planned}, ${en.home.week.today}`).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByLabel(`Thursday: ${en.home.week.planned}`).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByLabel(`Tuesday: ${en.home.week.rest}`).filter({ visible: true }).first()).toBeVisible();
  await expect(shown(page, en.plan.preview.kcal)).toBeVisible();
  await expect(shown(page, en.home.ring.left)).toBeVisible();
  await expect(page.getByRole('img', { name: /kcal eaten$/ }).filter({ visible: true }).first()).toBeVisible();
});
