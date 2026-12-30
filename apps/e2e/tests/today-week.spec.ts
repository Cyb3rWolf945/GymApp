import { expect, type Page, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #355: the violet header carries the week, three rings carry the day, and a missed workout gets two ways on.
// The pinned clock is a Monday; the sample plan trains Monday and Thursday.
const day = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const w = en.home.week;
const m = en.home.missed;

test('Today: the week strip marks today and the training days; the rings show kcal, protein and water', async ({ page }) => {
  await signedInWithPlan(page);
  await expect(day(page, `Monday: ${w.planned}, ${w.today}`)).toBeVisible();
  await expect(day(page, `Thursday: ${w.planned}`)).toBeVisible();
  await expect(day(page, `Tuesday: ${w.rest}`)).toBeVisible();
  for (const name of [/kcal eaten$/, /g protein eaten$/, /litres of water$/]) await expect(page.getByRole('button', { name }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByTestId('missed-card')).toHaveCount(0);
  await page.getByRole('button', { name: /litres of water$/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/quick-log/);
});

/** Wednesday of the same week: Monday's workout did not happen. */
async function missedMonday(page: Page) {
  const backend = await signedInWithPlan(page);
  await page.clock.setFixedTime(new Date('2026-11-25T10:00:00Z'));
  await page.reload();
  await expect(shown(page, m.title('Upper', 'Monday'))).toBeVisible();
  await expect(day(page, `Monday: ${w.missed}`)).toBeVisible();
  return backend;
}

test('a missed workout can move to today, with Undo', async ({ page }) => {
  const backend = await missedMonday(page);
  await button(page, m.move('Upper', m.today)).click();
  await expect(shown(page, m.moved('Upper', m.today))).toBeVisible();
  await expect(day(page, `Wednesday: ${w.planned}, ${w.today}`)).toBeVisible();
  await expect(day(page, `Monday: ${w.rest}`)).toBeVisible();
  await expect(page.getByTestId('workout-hero').filter({ visible: true })).toHaveCount(1);
  await expect.poll(() => (backend.state.profile?.onboarding as { weekPlan?: { moved: object } } | undefined)?.weekPlan?.moved).toEqual({ mon: 'wed' });
  await button(page, m.undo).filter({ visible: true }).first().click();
  await expect(shown(page, m.title('Upper', 'Monday'))).toBeVisible();
});

test('a missed workout can be skipped, with Undo, and stays skipped', async ({ page }) => {
  await missedMonday(page);
  await button(page, m.skip).click();
  await expect(shown(page, m.skipped('Upper'))).toBeVisible();
  await expect(page.getByTestId('missed-card')).toHaveCount(0);
  await expect(day(page, `Monday: ${w.rest}`)).toBeVisible();
  await page.reload();
  await expect(day(page, `Monday: ${w.rest}`)).toBeVisible();
  await expect(page.getByTestId('missed-card')).toHaveCount(0);
});

test('a change that cannot be saved says so, and the missed workout stays', async ({ page }) => {
  const backend = await missedMonday(page);
  backend.state.offline = true;
  await button(page, m.skip).click();
  await expect(shown(page, m.saveError)).toBeVisible();
  await expect(page.getByText(m.skipped('Upper'))).toHaveCount(0);
  await expect(shown(page, m.title('Upper', 'Monday'))).toBeVisible();
  await expect(day(page, `Monday: ${w.missed}`)).toBeVisible();
});

test('the avatar opens your profile', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, en.home.header.profile).click();
  await expect(page).toHaveURL(/\/profile/);
});
