import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #139: the photo path (scanner redesign: the log button names the meal, "Add to breakfast"; the portion size is a radio group). On the web a photo is chosen (shrunk in the page) and sent to `scan-food`, which the fake backend answers.
const f = en.food;
const p = f.photo;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

async function choosePhoto(page: Page) {
  await page.goto('/food');
  await button(page, f.photoCta).click();
  await expect(shown(page, p.title)).toBeVisible();
  await expect(shown(page, p.disclaimer)).toBeVisible();
  await page
    .getByTestId('photo-input')
    .setInputFiles({ name: 'plate.png', mimeType: 'image/png', buffer: PNG });
}

test('a photo lists the foods; match the one we could not name, edit the grams, log the meal', async ({
  page,
}) => {
  const backend = await signedInWithPlan(page);
  await choosePhoto(page);
  await expect(page.getByTestId('scan-item')).toHaveCount(2);
  // The sauce has no numbers yet: the meal cannot be logged.
  await expect(shown(page, p.notMatched('mystery sauce'))).toBeVisible();
  await expect(button(page, p.addTo('Breakfast'))).toBeDisabled();
  await expect(page.getByTestId('photo-total')).toHaveText(p.total(195));
  await page.getByLabel(p.searchFor('mystery sauce')).fill('avocado');
  await page.getByText('Avocado', { exact: true }).filter({ visible: true }).first().click();
  // 40 g of avocado (160 kcal per 100 g) adds 64 kcal.
  await expect(page.getByTestId('photo-total')).toHaveText(p.total(259));
  await page.getByLabel(p.gramsFor('Cooked rice')).fill('300');
  await expect(page.getByTestId('photo-total')).toHaveText(p.total(454));
  await button(page, p.addTo('Breakfast')).click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(2);
  expect(backend.state.foodLogs[0]).toMatchObject({
    name: 'Cooked rice',
    grams: 300,
    kcal: 390,
    source: 'photo',
  });
  expect(backend.state.foodLogs[1]).toMatchObject({
    name: 'Avocado',
    grams: 40,
    kcal: 64,
    source: 'photo',
  });
  expect(backend.functionCalls.filter((c) => c === 'scan-food')).toHaveLength(1);
  await expect(page).toHaveURL(/\/food/);
});

test('remove an item and add a food by hand, then log', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await choosePhoto(page);
  await button(page, p.remove('mystery sauce')).click();
  await expect(page.getByTestId('scan-item')).toHaveCount(1);
  await page.getByLabel(p.addLabel).fill('chicken');
  await page.getByText('Chicken breast', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByTestId('scan-item')).toHaveCount(2);
  await expect(page.getByTestId('photo-total')).toHaveText(p.total(360)); // 195 + 165 for 100 g
  await button(page, p.addTo('Breakfast')).click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(2);
  expect(backend.state.foodLogs.map((l) => l.source)).toEqual(['photo', 'photo']);
});

test('a plan without scans, or no scans left, says so and offers the other ways to log', async ({
  page,
}) => {
  const backend = await signedInWithPlan(page);
  backend.state.rpc['scan-food'] = 402;
  await choosePhoto(page);
  await expect(shown(page, p.noPlan)).toBeVisible();
  await expect(button(page, f.add)).toBeVisible();
  expect(backend.state.foodLogs).toHaveLength(0);
});

test('the plate carries a tag per food, and the grams follow the portion size', async ({ page }) => {
  await signedInWithPlan(page);
  await choosePhoto(page);
  const plate = page.getByTestId('scan-plate');
  await expect(plate).toBeVisible();
  await expect(page.getByTestId('scan-tag').first()).toHaveText(p.tag('Cooked rice', 150));
  await page.getByRole('radio', { name: p.sizes.large, exact: true }).click();
  await expect(page.getByTestId('scan-tag').first()).toHaveText(p.tag('Cooked rice', 210));
  await expect(page.getByLabel(p.gramsFor('Cooked rice'))).toHaveValue('210');
});

test('the Food tab has a teal Scan food button that opens the photo scanner', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/nutrition');
  const scan = button(page, f.scanFood);
  await expect(scan).toHaveCSS('background-color', 'rgb(22, 61, 54)'); // palettes.dark.tealTint: the suite runs dark
  await scan.click();
  await expect(page).toHaveURL(/\/scan-photo/);
});
