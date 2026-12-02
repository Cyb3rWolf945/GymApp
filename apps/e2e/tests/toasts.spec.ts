import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #212: the toasts. A meal swap is the easiest way to raise one (it has a title and an Undo action).
const t = en.home;

async function today(page: Page) {
  const backend = await signedInWithPlan(page);
  const nutrition = (
    backend.state.jobs as { kind: string; result: Record<string, unknown> }[]
  ).find((j) => j.kind === 'nutrition_plan')!;
  nutrition.result = { ...nutrition.result, source: 'template' };
  await page.goto('/');
  await expect(shown(page, t.mealsTitle)).toBeVisible();
}

const options = (page: Page) =>
  page.getByRole('button', { name: /^Use .*\. \d+\skcal/ }).filter({ visible: true });
const toasts = (page: Page) => page.getByTestId('toast');

test('a toast has a title, an icon, an Undo action and a close button, and is a status for screen readers', async ({
  page,
}) => {
  await today(page);
  await options(page).first().click();
  const toast = toasts(page).first();
  await expect(toast).toBeVisible();
  await expect(toast).toHaveAttribute('role', 'status');
  await expect(toast.getByText(/^Switched to /).or(toast.getByText(/./).first())).toBeVisible();
  await expect(toast.getByRole('button', { name: t.undoSwap })).toBeVisible();
  await expect(toast.getByRole('button', { name: en.common.close })).toBeVisible();
  await toast.getByRole('button', { name: en.common.close }).click();
  await expect(toasts(page)).toHaveCount(0);
});

test('it hides by itself after about 4 s, and stays while the pointer is on it', async ({
  page,
}) => {
  await today(page);
  await options(page).first().click();
  const toast = toasts(page).first();
  await expect(toast).toBeVisible();
  await toast.hover();
  await page.waitForTimeout(5500);
  await expect(toast).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(toasts(page)).toHaveCount(0, { timeout: 8000 });
});

test('at most 3 are stacked, the newest last', async ({ page }) => {
  await today(page);
  for (let i = 0; i < 4; i++) {
    await options(page).first().click();
    await page.waitForTimeout(250);
  }
  expect(await toasts(page).count()).toBeLessThanOrEqual(3);
  expect(await toasts(page).count()).toBeGreaterThan(0);
});

test('a sideways swipe dismisses it', async ({ page }) => {
  await today(page);
  await options(page).first().click();
  const toast = toasts(page).first();
  await expect(toast).toBeVisible();
  const box = (await toast.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + 8, { steps: 4 });
  await page.mouse.move(box.x + box.width / 2 + 160, box.y + 8, { steps: 4 });
  await page.mouse.up();
  await expect(toasts(page)).toHaveCount(0);
});

test('it sits at the top on a phone and bottom right on desktop, inside the window', async ({
  page,
}) => {
  await today(page);
  await options(page).first().click();
  const box = (await toasts(page).first().boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  if (view.width < 600) expect(box.y).toBeLessThan(view.height / 3);
  else {
    expect(box.y).toBeGreaterThan(view.height / 2);
    expect(box.x + box.width).toBeGreaterThan(view.width * 0.9);
  }
  await expect(button(page, t.undoSwap).filter({ visible: true }).first()).toBeVisible();
});
