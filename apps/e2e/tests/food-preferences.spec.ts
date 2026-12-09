import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #215: foods the user likes, a meal they ask for, and portions. Synthetic data only.
const n = en.nutrition;
const f = n.prefs;

async function nutrition(page: Page) {
  const backend = await signedInWithPlan(page);
  const job = (backend.state.jobs as { kind: string; result: Record<string, unknown> }[]).find(
    (j) => j.kind === 'nutrition_plan',
  )!;
  job.result = { ...job.result, source: 'template' };
  await page.goto('/nutrition');
  await expect(shown(page, f.title)).toBeVisible();
  return backend;
}
const card = (page: Page) => page.getByTestId('food-preferences').filter({ visible: true }).first();
const dinnerSwap = (page: Page) =>
  page.getByRole('button', { name: n.swapMeal }).filter({ visible: true }).nth(2);

test('add a liked food and a food to avoid, see them listed, remove one', async ({ page }) => {
  const backend = await nutrition(page);
  await card(page).getByRole('checkbox', { name: f.kinds.like }).click();
  await card(page).getByLabel(f.fieldLabel).fill('salmon');
  await card(page).getByText('Salmon', { exact: true }).click(); // a suggestion from the ingredients
  await expect(card(page).getByTestId('prefs-like')).toContainText('Salmon');
  expect(backend.state.foodPreferences).toMatchObject([{ kind: 'like', name: 'Salmon' }]);
  await card(page).getByRole('checkbox', { name: f.kinds.avoid }).click();
  await card(page).getByLabel(f.fieldLabel).fill('tofu');
  await button(page, f.add).filter({ visible: true }).first().click();
  await expect(card(page).getByTestId('prefs-avoid')).toContainText('tofu');
  await card(page)
    .getByRole('button', { name: f.remove('tofu') })
    .click();
  await expect(card(page).getByTestId('prefs-avoid')).toHaveCount(0);
  expect(backend.state.foodPreferences).toHaveLength(1);
});

test('empty and repeated entries say what is wrong', async ({ page }) => {
  await nutrition(page);
  await button(page, f.add).filter({ visible: true }).first().click();
  await expect(shown(page, f.empty)).toBeVisible();
  await card(page).getByLabel(f.fieldLabel).fill('oats');
  await button(page, f.add).filter({ visible: true }).first().click();
  await card(page).getByLabel(f.fieldLabel).fill('Oats');
  await button(page, f.add).filter({ visible: true }).first().click();
  await expect(shown(page, f.duplicate)).toBeVisible();
});

test('a liked food comes first in the swap options (the sample plan is vegan, so the food is tofu)', async ({
  page,
}) => {
  await nutrition(page);
  await card(page).getByLabel(f.fieldLabel).fill('tofu');
  await button(page, f.add).filter({ visible: true }).first().click();
  await expect(card(page).getByTestId('prefs-like')).toContainText('tofu');
  await dinnerSwap(page).click();
  const first = page.getByRole('button', { name: /^Use / }).filter({ visible: true }).first();
  await expect(first).toContainText('Tofu rice bowl');
});

test('type a meal you want: it finds a recipe, puts it in the plan, scaled to the slot', async ({
  page,
}) => {
  const backend = await nutrition(page);
  await dinnerSwap(page).click();
  await page.getByLabel(n.requestLabel).filter({ visible: true }).fill('some tofu bowl');
  await button(page, n.requestFind).filter({ visible: true }).click();
  const pick = page.getByRole('button', { name: /^Use Tofu rice bowl/ }).filter({ visible: true });
  await expect(pick).toBeVisible();
  await pick.click();
  await expect.poll(() => backend.state.mealSwaps.length).toBe(1);
  expect(backend.state.mealSwaps[0]).toMatchObject({ to_slug: 'tofu-bowl', meal_index: 2 });
  await expect(shown(page, n.swapDone('Tofu rice bowl'))).toBeVisible();
});

test('a request with no match says so', async ({ page }) => {
  await nutrition(page);
  await dinnerSwap(page).click();
  await page.getByLabel(n.requestLabel).filter({ visible: true }).fill('pancakes');
  await button(page, n.requestFind).filter({ visible: true }).click();
  await expect(shown(page, n.requestNone)).toBeVisible();
});

test('a bigger portion changes the meal in the plan and the totals', async ({ page }) => {
  const backend = await nutrition(page);
  await dinnerSwap(page).click();
  await button(page, n.portionsBigger).filter({ visible: true }).click();
  await expect.poll(() => backend.state.mealSwaps.length).toBe(1);
  expect(backend.state.mealSwaps[0]).toMatchObject({
    from_slug: 'lentil-curry',
    to_slug: 'lentil-curry',
    portions: 1.5,
  });
  await expect(shown(page, n.portionsDone(1.5))).toBeVisible();
  await expect(
    page
      .getByText(/Lentil curry · 900 kcal/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
});

test('Profile has an entry that leads to the food preferences', async ({ page }) => {
  await nutrition(page);
  await page.goto('/profile');
  await page.getByRole('button', { name: en.home.profile.tastes }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/nutrition/);
  await expect(card(page).getByLabel(f.fieldLabel)).toBeVisible();
});

// #271: nothing in the library matches, so the meal is built from our ingredients (the server checks allergies and diet and scales it).
test('a request with no match can be made: it shows up first, scaled to the slot, and goes into the plan', async ({ page }) => {
  const backend = await nutrition(page);
  await dinnerSwap(page).click();
  await page.getByLabel(n.requestLabel).filter({ visible: true }).fill('pancakes');
  await button(page, n.requestFind).filter({ visible: true }).click();
  await expect(shown(page, n.requestNone)).toBeVisible();
  await button(page, n.draftMake).filter({ visible: true }).click();
  await expect.poll(() => backend.functionCalls.filter((c) => c === 'meal-draft').length).toBe(1);
  const pick = page.getByRole('button', { name: /^Use Pancakes/ }).filter({ visible: true });
  await expect(pick).toBeVisible();
  await pick.click();
  await expect.poll(() => backend.state.mealSwaps.length).toBe(1);
  expect(backend.state.mealSwaps[0]).toMatchObject({ to_slug: 'draft-aaaa11112222', meal_index: 2 });
  await expect(shown(page, n.swapDone('Pancakes'))).toBeVisible();
});

test('when the meal cannot be made the server says why, and nothing is added', async ({ page }) => {
  const backend = await nutrition(page);
  backend.state.rpc['meal-draft'] = 429;
  await dinnerSwap(page).click();
  await page.getByLabel(n.requestLabel).filter({ visible: true }).fill('pancakes');
  await button(page, n.requestFind).filter({ visible: true }).click();
  await button(page, n.draftMake).filter({ visible: true }).click();
  await expect(shown(page, "You've used this month's new meals.")).toBeVisible();
  expect(backend.state.mealDrafts).toHaveLength(0);
});
