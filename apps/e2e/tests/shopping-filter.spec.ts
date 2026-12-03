import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

const s = en.nutrition.shopping;
const option = (dayType: string, slot: string, recipe: string) => s.mealOption(dayType, slot, recipe);

test('shopping list: pick a meal to see only its ingredients; All meals brings the full list back; the URL keeps the choice and checks are shared', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/shopping');
  // The full list: breakfast, lunch and dinner ingredients.
  await expect(shown(page, 'Rolled oats')).toBeVisible();
  await expect(shown(page, 'Chicken breast')).toBeVisible();
  await expect(shown(page, 'Red lentils')).toBeVisible();

  // Open the dropdown: All meals plus every meal of the plan, as Nutrition names them.
  const dropdown = page.getByTestId('shopping-meal').filter({ visible: true });
  await expect(dropdown).toHaveAccessibleName(`${s.filter}: ${s.allMeals}`);
  await dropdown.click();
  await expect(page.getByRole('checkbox', { name: option(en.home.dayType.training, 'Breakfast', 'Oats and berries'), exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Rest day · Dinner · Lentil curry/ }).filter({ visible: true })).toBeVisible();

  // Pick the training-day lunch: only the chicken rice bowl's ingredients, still grouped by category.
  await page.getByRole('checkbox', { name: option(en.home.dayType.training, 'Lunch', 'Chicken rice bowl'), exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/shopping\?meal=0-1/);
  await expect(shown(page, 'Chicken breast')).toBeVisible();
  await expect(shown(page, 'Cooked rice')).toBeVisible();
  await expect(shown(page, en.nutrition.shopping.categories.meat)).toBeVisible();
  await expect(page.getByText('Rolled oats', { exact: true }).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText('Red lentils', { exact: true }).filter({ visible: true })).toHaveCount(0);

  // The choice survives a reload (it is in the URL).
  await page.reload();
  await expect(shown(page, 'Chicken breast')).toBeVisible();
  await expect(page.getByText('Rolled oats', { exact: true }).filter({ visible: true })).toHaveCount(0);

  // Checked state is shared between views: tick chicken here, see it ticked in the full list.
  await shown(page, 'Chicken breast').click();
  await expect.poll(() => backend.writesTo('/shopping_list_items').length).toBeGreaterThan(0);
  await page.getByTestId('shopping-meal').filter({ visible: true }).click();
  await page.getByRole('checkbox', { name: s.allMeals, exact: true }).filter({ visible: true }).click();
  await expect(page).not.toHaveURL(/meal=/);
  await expect(shown(page, 'Rolled oats')).toBeVisible();
  await expect(shown(page, 'Red lentils')).toBeVisible();
  await expect(page.getByText(s.checkedCount(1, 6)).filter({ visible: true }).first()).toBeVisible();
});

test('a meal that is not in the plan falls back to All meals', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/shopping?meal=9-9');
  await expect(shown(page, 'Rolled oats')).toBeVisible();
  await expect(page.getByTestId('shopping-meal').filter({ visible: true })).toHaveAccessibleName(`${s.filter}: ${s.allMeals}`);
});
