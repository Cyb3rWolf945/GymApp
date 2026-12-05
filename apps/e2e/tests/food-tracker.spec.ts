import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #139: the food tracker. Logging by hand: search the catalogue, say the grams, see the day against the target.
const f = en.food;

test('Today leads to the food log; an empty day says so and shows the day against the target', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, f.logCta).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/food/);
  await expect(shown(page, f.title)).toBeVisible();
  await expect(shown(page, f.emptyTitle)).toBeVisible();
  await expect(shown(page, f.eaten)).toBeVisible();
});

test('log a food by hand: search, grams, the total and the meal group follow; Remove has Undo', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/food');
  await button(page, f.add).click();
  await page.getByLabel(f.searchLabel).fill('rice');
  await page.getByRole('button', { name: /^Cooked rice/ }).filter({ visible: true }).first().click();
  await page.getByLabel(f.grams).fill('150');
  await button(page, f.logIt('Cooked rice', 150)).click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(1);
  expect(backend.state.foodLogs[0]).toMatchObject({ name: 'Cooked rice', grams: 150, kcal: 195, protein_g: 4.1, carbs_g: 42, fat_g: 0.5, source: 'manual' });
  // The day now shows it: 195 kcal eaten, and the row under its meal.
  await expect(shown(page, '195 kcal')).toBeVisible();
  await expect(page.getByText(f.rowDetail(150, 195), { exact: true }).filter({ visible: true }).first()).toBeVisible();
  // Remove it, then Undo puts it back.
  await button(page, f.remove).filter({ visible: true }).first().click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(0);
  await expect(shown(page, f.emptyTitle)).toBeVisible();
  await button(page, f.undo).filter({ visible: true }).first().click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(1);
});

test('a bad amount is refused with a plain message and nothing is saved', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/food');
  await button(page, f.add).click();
  await page.getByLabel(f.searchLabel).fill('oats');
  await page.getByRole('button', { name: /^Rolled oats/ }).filter({ visible: true }).first().click();
  await page.getByLabel(f.grams).fill('0');
  await button(page, f.logIt('Rolled oats', 0)).click();
  await expect(shown(page, f.gramsError)).toBeVisible();
  expect(backend.state.foodLogs).toHaveLength(0);
});

test('when the food log cannot be read (for example the table is not there yet) it says so, with Try again, and does not crash', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.failing.push('food_logs');
  await page.goto('/food');
  await expect(shown(page, f.loadError)).toBeVisible();
  backend.state.failing = backend.state.failing.filter((t) => t !== 'food_logs');
  await button(page, en.common.retry).filter({ visible: true }).first().click();
  await expect(shown(page, f.emptyTitle)).toBeVisible();
});
