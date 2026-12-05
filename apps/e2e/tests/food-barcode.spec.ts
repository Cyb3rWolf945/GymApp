import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #139: the barcode path. On the web the numbers are typed (no camera); the lookup is the same `barcode-lookup` call.
const f = en.food;
const s = f.scan;

async function open(page: import('@playwright/test').Page) {
  await page.goto('/food');
  await button(page, f.scanCta).click();
  await expect(shown(page, s.title)).toBeVisible();
}

test('type a barcode: the product shows, set the grams, log it; the food log has it', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await open(page);
  await page.getByLabel(s.manualLabel).fill('4006381333931');
  await button(page, s.look).click();
  await expect(shown(page, 'Muesli')).toBeVisible();
  await expect(shown(page, s.per100(360))).toBeVisible();
  await page.getByLabel(f.grams).fill('50');
  await button(page, s.logIt('Muesli (Acme)', 50)).click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(1);
  expect(backend.state.foodLogs[0]).toMatchObject({ name: 'Muesli (Acme)', grams: 50, kcal: 180, protein_g: 4.5, carbs_g: 31, fat_g: 3.5, source: 'barcode', food_ref: '4006381333931' });
  await expect(page).toHaveURL(/\/food/);
  await expect(page.getByText(f.rowDetail(50, 180), { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test('a barcode with a wrong check digit is refused without asking the server', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await open(page);
  await page.getByLabel(s.manualLabel).fill('4006381333932');
  await button(page, s.look).click();
  await expect(shown(page, s.invalid)).toBeVisible();
  expect(backend.functionCalls.filter((c) => c.startsWith('barcode-lookup'))).toEqual([]);
});

test('a product that is not found says so and offers the search; a server error says to try again', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await open(page);
  await page.getByLabel(s.manualLabel).fill('5449000000996');
  await button(page, s.look).click();
  await expect(shown(page, s.notFound)).toBeVisible();
  await expect(button(page, s.search)).toBeVisible();
  await page.getByLabel(s.manualLabel).fill('3017620422003');
  await button(page, s.look).click();
  await expect(shown(page, s.error)).toBeVisible();
  expect(backend.state.foodLogs).toHaveLength(0);
});

test('on the web there is no camera view, only the typed entry', async ({ page }) => {
  await signedInWithPlan(page);
  await open(page);
  await expect(shown(page, s.bodyWeb)).toBeVisible();
  await expect(page.getByLabel(s.cameraLabel)).toHaveCount(0);
});
