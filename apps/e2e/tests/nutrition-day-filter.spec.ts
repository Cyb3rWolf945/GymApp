import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

// #309: Nutrition can show all days, only training days or only rest days. All is the default.
const n = en.nutrition;

test('Nutrition: the day filter shows all days, then only training days, then only rest days', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/nutrition');
  await expect(shown(page, en.home.nutritionTitle)).toBeVisible();
  const cards = (label: string) => page.getByText(new RegExp(`· ${label}$`)).filter({ visible: true });
  await expect(cards(en.home.dayType.training)).not.toHaveCount(0);
  await expect(cards(en.home.dayType.rest)).not.toHaveCount(0);
  const all = await page.getByText(/· (Training|Rest) day$/).filter({ visible: true }).count();
  expect(all).toBe(7);
  await page.getByRole('radio', { name: n.dayFilter.training, exact: true }).filter({ visible: true }).first().click();
  await expect(cards(en.home.dayType.rest)).toHaveCount(0);
  await expect(cards(en.home.dayType.training)).not.toHaveCount(0);
  await page.getByRole('radio', { name: n.dayFilter.rest, exact: true }).filter({ visible: true }).first().click();
  await expect(cards(en.home.dayType.training)).toHaveCount(0);
  await expect(cards(en.home.dayType.rest)).not.toHaveCount(0);
  await page.getByRole('radio', { name: n.dayFilter.all, exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText(/· (Training|Rest) day$/).filter({ visible: true })).toHaveCount(7);
});
