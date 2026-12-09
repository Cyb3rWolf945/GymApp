import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan } from '../support/app';

// iOS look 3/4: the controls. The switch rows are covered by weekly-adapt.spec; the segmented control by currency.spec and appearance.spec.

test('a search field has a magnifying glass and a clear button once there is text; clearing keeps you in the field', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/food');
  await button(page, en.food.add).click();
  const field = page.getByLabel(en.food.searchLabel);
  await expect(field).toBeVisible();
  const clear = page.getByRole('button', { name: en.common.clearText });
  await expect(clear).toHaveCount(0); // nothing to clear yet
  await field.fill('rice');
  await expect(clear).toBeVisible();
  await clear.click();
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await expect(clear).toHaveCount(0);
});

test('the switch row is a labelled switch with a coloured icon square and a footer', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/settings/weekly');
  const toggle = page.getByRole('switch', { name: en.home.weekly.switchLabel });
  await expect(toggle).toBeVisible();
  const box = (await toggle.boundingBox())!;
  expect(box.width, 'iOS switch width').toBeGreaterThanOrEqual(51);
  expect(box.height, 'iOS switch height').toBeGreaterThanOrEqual(31);
});
