import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan } from '../support/app';

// #216: the first-visit tour of each main page, seen once per user (profiles.onboarding_tips_seen).
const c = en.tour;
const today = c.pages.today;
// These run on the real clock, so the workout card depends on the weekday (a rest day has no "Start workout"): wait for the meals card, which Today always shows.

async function newUser(page: Page, seen: Record<string, boolean> = {}) {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.profile = {
    user_id: '00000000-0000-4000-8000-0000000000e2',
    onboarding_tips_seen: seen,
  };
  return backend;
}
const dialog = (page: Page, title: string) => page.getByRole('dialog', { name: title });
const seenOf = (backend: Awaited<ReturnType<typeof newUser>>) =>
  (backend.state.profile as { onboarding_tips_seen: Record<string, boolean> }).onboarding_tips_seen;

test('a new user sees the Today tour once: Next, Back, dots, then Got it; not again after a reload', async ({
  page,
}) => {
  const backend = await newUser(page);
  await page.goto('/');
  await expect(dialog(page, today[0].title)).toBeVisible();
  await expect(dialog(page, today[0].title)).toContainText(today[0].body);
  await expect(page.getByLabel(c.stepOf(1, today.length)).filter({ visible: true })).toBeVisible();
  await button(page, c.next).filter({ visible: true }).click();
  await expect(dialog(page, today[1].title)).toBeVisible();
  await expect(page.getByLabel(c.stepOf(2, today.length)).filter({ visible: true })).toBeVisible();
  await button(page, c.back).filter({ visible: true }).click();
  await expect(dialog(page, today[0].title)).toBeVisible();
  for (let i = 0; i < today.length - 1; i++)
    await button(page, c.next).filter({ visible: true }).click();
  await button(page, c.done).filter({ visible: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => seenOf(backend).today).toBe(true);
  await page.reload();
  await expect(
    page.getByText(en.home.mealsTitle, { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Skip closes the tour and counts as seen', async ({ page }) => {
  const backend = await newUser(page);
  await page.goto('/');
  await button(page, c.skip).filter({ visible: true }).first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => seenOf(backend).today).toBe(true);
});

test('each page has its own tour, once', async ({ page }) => {
  await newUser(page, { today: true });
  await page.goto('/plan');
  await expect(dialog(page, c.pages.plan[0].title)).toBeVisible();
  await button(page, c.skip).filter({ visible: true }).first().click();
  await page.goto('/shopping');
  await expect(dialog(page, c.pages.shopping[0].title)).toBeVisible();
});

test('the state lives in the database: another device with nothing stored does not see a seen tour again', async ({
  page,
}) => {
  await newUser(page, { today: true });
  await page.goto('/');
  await expect(
    page.getByText(en.home.mealsTitle, { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(
    page.getByText(en.home.mealsTitle, { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Settings: Show tips again resets them, and Today shows its tour again', async ({ page }) => {
  const backend = await newUser(page, {
    today: true,
    plan: true,
    nutrition: true,
    progress: true,
    settings: true,
  });
  await page.goto('/settings');
  await expect(page.getByText(c.showAgainBody).filter({ visible: true }).first()).toBeVisible();
  await button(page, c.showAgain).filter({ visible: true }).first().click();
  await expect.poll(() => Object.keys(seenOf(backend)).length).toBe(0);
  await expect(page.getByText(c.showAgainDone).filter({ visible: true }).first()).toBeVisible();
  await page.goto('/');
  await expect(dialog(page, today[0].title)).toBeVisible();
});

test('without a profile row nothing pops up (no tour on every page)', async ({ page }) => {
  await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/plan');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
