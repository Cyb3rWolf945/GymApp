import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

const nav = en.common.nav;

test.describe('Home from any screen opened by a link', () => {
  for (const path of ['/recipe/oats-and-berries', '/exercise/barbell-bench-press', '/shopping']) {
    test(`${path}: Go to home returns to Today`, async ({ page }) => {
      await signedInWithPlan(page);
      await page.goto(path); // a deep link: no history behind it
      const home = page.getByRole('button', { name: nav.goHome }).filter({ visible: true });
      await expect(home).toHaveCount(1);
      // The screen fades and scales in: measure once it has settled to its real size.
      await expect.poll(async () => { const b = await home.boundingBox(); return Math.min(b?.height ?? 0, b?.width ?? 0); }).toBeGreaterThanOrEqual(47.5);
      await home.click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByTestId('nav-header').filter({ visible: true })).toHaveCount(0); // Today is a tab: no header
    });
  }

  test('the back arrow with no history also lands on Today', async ({ page }) => {
    await signedInWithPlan(page);
    await page.goto('/shopping');
    await page.getByRole('button', { name: nav.back }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('the main tabs have no header', async ({ page }) => {
    await signedInWithPlan(page);
    for (const p of ['/', '/plan', '/nutrition', '/progress', '/settings']) {
      await page.goto(p);
      await expect(page.getByTestId('nav-header')).toHaveCount(0);
    }
  });

  test('a signed-out screen goes back to the start page', async ({ page }) => {
    await page.goto('/legal/privacy');
    await page.getByRole('button', { name: nav.goStart }).filter({ visible: true }).click();
    await expect(page).not.toHaveURL(/legal/);
  });
});
