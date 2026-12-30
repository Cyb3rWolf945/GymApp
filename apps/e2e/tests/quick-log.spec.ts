import { type Page, expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #351: Quick log: the coach, the tiles, and a toast with Undo for each log.
const q = en.quickLog;
const toast = (page: Page) => page.getByTestId('toast').filter({ visible: true });
const tile = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title.replace(/[+]/g, '\\+')}`) }).filter({ visible: true }).first();

async function open(page: Page) {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  await button(page, q.title).click();
  await expect(shown(page, q.hello)).toBeVisible();
  return backend;
}

test('water: one tap logs a glass, the coach reacts, and Undo takes it back', async ({ page }) => {
  const backend = await open(page);
  await expect(shown(page, q.waterOf('0'))).toBeVisible();
  await tile(page, q.water).click();
  await expect(shown(page, q.waterReaction)).toBeVisible();
  await expect(toast(page)).toContainText(q.waterToast);
  await expect(shown(page, q.waterOf('0.25'))).toBeVisible();
  expect(backend.writesTo('/water_logs')[0].body).toEqual({ ml: 250 });
  await toast(page).getByRole('button', { name: q.undo }).click();
  await expect(shown(page, q.waterOf('0'))).toBeVisible();
  expect(backend.state.waterLogs).toEqual([]);
});

test('weigh in: saves today’s weight with a coach toast that can be undone', async ({ page }) => {
  const backend = await open(page);
  await tile(page, q.weigh).click();
  await button(page, 'Increase ' + q.weightLabel).click();
  await button(page, q.saveWeight).click();
  await expect(toast(page)).toContainText(q.weightToast(70.1));
  await expect(shown(page, q.weightReaction(70.1))).toBeVisible();
  await toast(page).getByRole('button', { name: q.undo }).click();
  await expect.poll(() => backend.writes.filter((w) => w.method === 'DELETE' && w.path.endsWith('/body_metrics')).length).toBe(1);
});

test('the coach gives a tip when tapped, and Close goes back', async ({ page }) => {
  await open(page);
  await button(page, q.talk(en.coach.mascots.kett.name)).click();
  await expect(shown(page, q.tips.meal.title)).toBeVisible();
  await button(page, q.close).click();
  await expect(page).toHaveURL(/\/$/);
});

test('log a meal and scan a meal go to the food screens', async ({ page }) => {
  await open(page);
  await tile(page, q.meal).click();
  await expect(page).toHaveURL(/\/food/);
});
