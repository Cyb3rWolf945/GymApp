import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, openSettings, shown, signedInWithPlan } from '../support/app';

// docs/DESIGN.md §4: on a phone the bar is docked to the bottom edge with Today, Train, the raised Log button, Food and Progress;
// wider windows keep a side navigation with the Log button under it.
const phoneOnly = () => test.info().project.name === 'phone';
const tabs = en.home.tabs;
const log = (page: import('@playwright/test').Page) => button(page, en.quickLog.title);

test('phone: the bar is docked to the bottom edge, full width, with the Log button raised in the middle', async ({ page }) => {
  test.skip(!phoneOnly(), 'the docked bar is the phone layout');
  await signedInWithPlan(page);
  const viewport = page.viewportSize()!;
  const all = page.getByRole('tab');
  await expect(all.first()).toBeVisible();
  expect(await all.allInnerTexts()).toEqual([tabs.today, tabs.plan, tabs.nutrition, tabs.progress].map((x) => expect.stringContaining(x)));
  const first = (await all.first().boundingBox())!;
  const last = (await all.last().boundingBox())!;
  expect(first.x, 'starts near the left edge').toBeLessThanOrEqual(8);
  expect(last.x + last.width, 'ends near the right edge').toBeGreaterThanOrEqual(viewport.width - 8);
  expect(first.y + first.height, 'docked: no gap under the bar').toBeGreaterThanOrEqual(viewport.height - 1);
  expect(first.height, 'a tap target').toBeGreaterThanOrEqual(44);
  const box = (await log(page).boundingBox())!;
  expect(box.y, 'raised above the bar').toBeLessThan(first.y);
  expect(box.width).toBeGreaterThanOrEqual(62);
  expect(Math.abs(box.x + box.width / 2 - viewport.width / 2), 'in the middle').toBeLessThanOrEqual(2);
});

test('phone: the bar stays put while the page scrolls (it does not hide)', async ({ page }) => {
  test.skip(!phoneOnly(), 'the docked bar is the phone layout');
  await signedInWithPlan(page);
  await openSettings(page);
  const tab = page.getByRole('tab', { name: tabs.today, exact: true });
  const before = (await tab.boundingBox())!;
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  const after = (await tab.boundingBox())!;
  expect(after.y).toBe(before.y);
});

test('the Log button opens Quick log; the active tab is marked', async ({ page }) => {
  await signedInWithPlan(page);
  await expect(page.getByRole('tab', { name: tabs.today, exact: true })).toHaveAttribute('aria-selected', 'true');
  await log(page).click();
  await expect(page).toHaveURL(/\/quick-log/);
  await expect(shown(page, en.quickLog.hello)).toBeVisible();
});
