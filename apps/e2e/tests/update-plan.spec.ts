import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

const t = en.home.update;

test('Update my plan: the page says what it uses and changes, one button starts it, and the result replaces it', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/update-plan');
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

  // Keep leaves for the plan; nothing is reverted.
  await button(page, t.keep).click();
  await expect(page).toHaveURL(/\/plan/);
  expect(backend.writesTo('/rpc/revert_plan_update')).toHaveLength(0);
});

test('Go back after an update sets the new plan aside and returns to the old one', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false }); // toasts animate with the real clock
  await page.goto('/update-plan');
  await button(page, t.action).click();
  await expect(page.getByTestId('update-result')).toBeVisible();
  await button(page, t.revert).click();
  await expect(page).toHaveURL(/\/plan/);
  const call = backend.writesTo('/rpc/revert_plan_update').at(-1)!.body as { p_job_ids: string[] };
  expect([...call.p_job_ids].sort()).toEqual(['40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002']);
  const jobs = backend.state.jobs as { id: string; adapt_state: string | null }[];
  expect(jobs.filter((j) => j.adapt_state === 'reverted')).toHaveLength(2);
  // The old plan is back: the Plan tab still shows its workouts (the week rows use the day names).
  await expect(page.getByTestId('plan-row-mon').filter({ visible: true }).first()).toContainText('Upper body');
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
