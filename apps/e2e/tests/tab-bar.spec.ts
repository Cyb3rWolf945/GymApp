import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan } from '../support/app';

// iOS look 2/4: on a phone the tab bar is docked to the bottom edge, full width, with the round action above it; wider windows keep
// a side navigation. The pinned clock is a Monday (a training day), so the round action is "Start today's workout".
const phoneOnly = () => test.info().project.name === 'phone';

test('phone: the bar is docked to the bottom edge, full width, with the round action above it', async ({ page }) => {
  test.skip(!phoneOnly(), 'the docked bar is the phone layout');
  await signedInWithPlan(page);
  const viewport = page.viewportSize()!;
  const tabs = page.getByRole('tab');
  await expect(tabs.first()).toBeVisible();
  expect(await tabs.count()).toBe(5);
  const first = (await tabs.first().boundingBox())!;
  const last = (await tabs.last().boundingBox())!;
  expect(first.x, 'starts at the left edge').toBeLessThanOrEqual(1);
  expect(last.x + last.width, 'ends at the right edge').toBeGreaterThanOrEqual(viewport.width - 1);
  expect(first.y + first.height, 'docked: no gap under the bar').toBeGreaterThanOrEqual(viewport.height - 1);
  expect(first.height, 'a tap target').toBeGreaterThanOrEqual(44);
  const fab = button(page, en.home.fab.start);
  await expect(fab).toBeVisible();
  const fabBox = (await fab.boundingBox())!;
  expect(fabBox.y + fabBox.height, 'the round action floats above the bar').toBeLessThanOrEqual(first.y);
  expect(fabBox.width, 'round action: a tap target').toBeGreaterThanOrEqual(48);
});

test('phone: the bar stays put while the page scrolls (it does not hide)', async ({ page }) => {
  test.skip(!phoneOnly(), 'the docked bar is the phone layout');
  await signedInWithPlan(page);
  await page.getByRole('tab', { name: en.home.tabs.settings, exact: true }).click();
  const tab = page.getByRole('tab', { name: en.home.tabs.today, exact: true });
  const before = (await tab.boundingBox())!;
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  const after = (await tab.boundingBox())!;
  expect(after.y).toBe(before.y);
});

test('the round action starts the workout; the active tab is marked', async ({ page }) => {
  test.skip(!phoneOnly(), 'the docked bar is the phone layout');
  await signedInWithPlan(page);
  await expect(page.getByRole('tab', { name: en.home.tabs.today, exact: true })).toHaveAttribute('aria-selected', 'true');
  await button(page, en.home.fab.start).click();
  await expect(page).toHaveURL(/\/workout/);
});

test('wider windows keep the side navigation and have no round action', async ({ page }) => {
  test.skip(phoneOnly(), 'phone has the docked bar');
  await signedInWithPlan(page);
  await expect(page.getByRole('tab', { name: en.home.tabs.today, exact: true })).toBeVisible();
  await expect(button(page, en.home.fab.start)).toHaveCount(0);
});
