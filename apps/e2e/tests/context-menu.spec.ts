import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// iOS look 4/4: a long-press (right-click on the web) on a row opens a menu with the row as its preview and its actions.
const f = en.food;

test('right-click on a logged food opens a menu with Remove; Remove has Undo; Cancel closes it', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/food');
  await button(page, f.add).click();
  await page.getByLabel(f.searchLabel).fill('rice');
  await page.getByRole('button', { name: /^Cooked rice/ }).filter({ visible: true }).first().click();
  await page.getByLabel(f.grams).fill('150');
  await button(page, f.logIt('Cooked rice', 150)).click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(1);

  const row = page.getByText(f.rowDetail(150, 195), { exact: true }).filter({ visible: true }).first();
  await row.click({ button: 'right' });
  await expect(shown(page, en.common.cancel)).toBeVisible();
  await button(page, en.common.cancel).filter({ visible: true }).last().click();
  expect(backend.state.foodLogs.length).toBe(1);

  await row.click({ button: 'right' });
  await button(page, f.remove).filter({ visible: true }).last().click();
  await expect.poll(() => backend.state.foodLogs.length).toBe(0);
  await expect(button(page, f.undo)).toBeVisible();
});
