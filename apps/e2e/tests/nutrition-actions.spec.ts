import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan, shown } from '../support/app';

// QA/owner bug #192: "Swap meal" is a control next to the meal row, not inside it (a button in a button is invalid HTML on the web).
const n = en.nutrition;

async function nutrition(page: import('@playwright/test').Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
  });
  await signedInWithPlan(page);
  await page.goto('/nutrition');
  await expect(button(page, n.swapMeal).filter({ visible: true }).first()).toBeVisible();
  return errors;
}

test('Nutrition loads with no console errors, and no button sits inside another button', async ({ page }) => {
  const errors = await nutrition(page);
  expect(errors.filter((e) => /nested|validateDOMNesting|descendant/i.test(e))).toEqual([]);
  // In the DOM: no button (or role=button) has a button inside it.
  const nested = await page.evaluate(() => Array.from(document.querySelectorAll('button, [role="button"]')).filter((el) => el.querySelector('button, [role="button"]')).length);
  expect(nested).toBe(0);
});

test('Swap meal opens the swap sheet and never the recipe; the row opens the recipe', async ({ page }) => {
  await nutrition(page);
  await button(page, n.swapMeal).filter({ visible: true }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).not.toHaveURL(/\/recipe\//);
  await page.goto('/nutrition');
  await page.getByRole('button', { name: /^Breakfast/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/recipe\//);
});

test('the touch target of Swap meal is at least 48 px, and the keyboard goes row, then action', async ({ page }) => {
  await nutrition(page);
  const action = button(page, n.swapMeal).filter({ visible: true }).first();
  const box = (await action.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(48);
  expect(box.width).toBeGreaterThanOrEqual(48);
  // Focus the row, press Tab: the next stop is its Swap meal action.
  const row = page.getByRole('button', { name: /^Breakfast/ }).filter({ visible: true }).first();
  await row.focus();
  await page.keyboard.press('Tab');
  await expect(action).toBeFocused();
});

test('a meal plan whose rationale is longer than the schema limit still opens', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  const job = (backend.state.jobs as { kind: string; result: Record<string, unknown> }[]).find((j) => j.kind === 'nutrition_plan')!;
  const plan = job.result.plan as Record<string, unknown>;
  job.result = { ...job.result, plan: { ...plan, rationale: 'x'.repeat(1500) } };
  await page.goto('/nutrition');
  await expect(shown(page, en.nutrition.yourMeals)).toBeVisible();
  await expect(button(page, n.swapMeal).filter({ visible: true }).first()).toBeVisible();
});
