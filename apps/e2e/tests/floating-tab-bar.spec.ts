import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan } from '../support/app';

// #281: on a phone the tab bar floats (a pill with a round action beside it); wider windows keep the side navigation.
// The pinned clock is a Monday (a training day), so the round action is "Start today's workout".
const phoneOnly = () => test.info().project.name === 'phone';

test('phone: the bar floats above the page edge with the round action beside it', async ({ page }) => {
  test.skip(!phoneOnly(), 'the floating bar is the phone layout');
  await signedInWithPlan(page);
  const fab = button(page, en.home.fab.start);
  await expect(fab).toBeVisible();
  const tab = page.getByRole('tab', { name: en.home.tabs.today, exact: true });
  const tabBox = (await tab.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(tabBox.y + tabBox.height, 'floats: a gap under the bar').toBeLessThan(viewport.height - 8);
  expect(await page.getByRole('tab').count()).toBe(5);
  expect((await fab.boundingBox())!.width, 'round action: a tap target').toBeGreaterThanOrEqual(48);
});

test('the round action starts the workout; the active tab is marked', async ({ page }) => {
  test.skip(!phoneOnly(), 'the floating bar is the phone layout');
  await signedInWithPlan(page);
  await expect(page.getByRole('tab', { name: en.home.tabs.today, exact: true })).toHaveAttribute('aria-selected', 'true');
  await button(page, en.home.fab.start).click();
  await expect(page).toHaveURL(/\/workout/);
});

test('wider windows keep the side navigation and have no round action', async ({ page }) => {
  test.skip(phoneOnly(), 'phone has the floating bar');
  await signedInWithPlan(page);
  await expect(page.getByRole('tab', { name: en.home.tabs.today, exact: true })).toBeVisible();
  await expect(button(page, en.home.fab.start)).toHaveCount(0);
});
