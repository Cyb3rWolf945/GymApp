import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

const n = en.nutrition;
const i = n.ingredients;

test('swap an ingredient in a meal: the meal, its calories and the shopping list follow; Undo puts it back', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false }); // toasts animate with the real clock
  await page.goto('/nutrition');
  await expect(page.getByText(/Chicken rice bowl · 680 kcal/).filter({ visible: true }).first()).toBeVisible();

  // Open the meal's menu, then "Edit ingredients" and pick the ingredient to swap.
  await button(page, n.swapMeal).filter({ visible: true }).nth(1).click(); // the lunch of the first day card
  await button(page, n.editIngredients).filter({ visible: true }).click();
  await shown(page, 'Chicken breast').click();
  // Only foods that fit are offered: not what is already in the recipe, with the calories and protein change shown.
  await expect(page.getByRole('button', { name: /^Cooked rice/ }).filter({ visible: true })).toHaveCount(0);
  const chickpeas = page.getByRole('button', { name: /^Chickpeas/ }).filter({ visible: true }).first();
  await expect(chickpeas).toContainText('kcal');
  await chickpeas.click();

  await expect.poll(() => backend.state.ingredientEdits.length).toBe(1);
  expect(backend.state.ingredientEdits[0]).toMatchObject({ recipe_slug: 'chicken-rice-bowl', from_ingredient: 'Chicken breast', to_ingredient: 'Chickpeas', day_index: 0, meal_index: 1 });
  // The plan shows the edited meal, with other calories than the 680 kcal of the recipe as it was.
  await expect(page.getByText(/Chicken rice bowl \(with chickpeas\)/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/Chicken rice bowl \(with chickpeas\) · \d+ kcal/).filter({ visible: true }).first()).not.toContainText('680 kcal');

  // The shopping list has chickpeas instead of chicken.
  await button(page, n.shoppingList).click();
  await expect(shown(page, 'Chickpeas')).toBeVisible();
  await expect(page.getByText('Chicken breast', { exact: true }).filter({ visible: true })).toHaveCount(0);
});

test('Undo removes the swap', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/nutrition');
  await button(page, n.swapMeal).filter({ visible: true }).nth(1).click();
  await button(page, n.editIngredients).filter({ visible: true }).click();
  await shown(page, 'Chicken breast').click();
  await page.getByRole('button', { name: /^Chickpeas/ }).filter({ visible: true }).first().click();
  await expect.poll(() => backend.state.ingredientEdits.length).toBe(1);
  await button(page, i.undo).filter({ visible: true }).first().click();
  await expect.poll(() => backend.state.ingredientEdits.length).toBe(0);
  await expect(page.getByText(/\(with chickpeas\)/).filter({ visible: true })).toHaveCount(0);
});
