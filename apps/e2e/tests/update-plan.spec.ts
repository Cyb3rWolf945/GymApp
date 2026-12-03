import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

const t = en.home.update;

test('Update my plan: the page says what it uses and changes, one button starts it, and the result replaces it', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/plan');
  await button(page, t.action).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/update-plan/);

  // Before anything starts: what it uses, what it changes, nothing sent yet.
  await expect(shown(page, t.pageTitle)).toBeVisible();
  await expect(shown(page, t.usesTitle)).toBeVisible();
  for (const u of t.uses) await expect(shown(page, u.text)).toBeVisible();
  await expect(shown(page, t.changesTitle)).toBeVisible();
  expect(backend.functionCalls).not.toContain('generate-plan');

  // One primary button; the progress and then the result are on the same page.
  await button(page, t.action).click();
  await expect.poll(() => backend.functionCalls.filter((n) => n === 'generate-plan').length).toBe(2);
  await expect(page.getByTestId('update-result')).toBeVisible();
  await expect(shown(page, t.doneTitle)).toBeVisible();
  await expect(shown(page, t.noChanges)).toBeVisible();
  await expect(page).toHaveURL(/\/update-plan/);

  // Keep leaves for the plan.
  await button(page, t.keep).click();
  await expect(page).toHaveURL(/\/plan/);
});

test('a failed update says so and Try again starts it again', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.generation = 'fail-once';
  await page.goto('/update-plan');
  await button(page, t.action).click();
  await expect(shown(page, t.error)).toBeVisible();
  await button(page, en.plan.generating.retry).click();
  await expect(page.getByTestId('update-result')).toBeVisible();
});
