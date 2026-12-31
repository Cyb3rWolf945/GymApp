import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan, start } from '../support/app';

// Without reduced motion: every route fades/slides in and settles (fully opaque, no leftover offset), on the theme
// background (no white flash), with no console errors.
test.use({ reducedMotion: 'no-preference' });

const DARK_BACKGROUND = 'rgb(20, 18, 38)'; // palettes.dark.background

let withTransition = 0;
async function settles(page: Page, path: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource|status of 4|status of 5/i.test(m.text()) && errors.push(m.text()));
  await page.goto(path);
  await expect(page.locator('body')).not.toBeEmpty();
  // The page background is the theme's, never white, from the first paint to the end.
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), `${path} background`).toBe(DARK_BACKGROUND);
  // Pushed pages and detail sheets wrap their content in a transition: it ends opaque and in place.
  const t = page.getByTestId('screen-transition').filter({ visible: true }).first();
  // The screen renders a moment after the page loads; some routes send you elsewhere (no active workout, already subscribed).
  await t.waitFor({ state: 'attached', timeout: 2_500 }).catch(() => undefined);
  if (await t.count()) {
    withTransition += 1;
    await expect
      .poll(() => t.evaluate((el) => { const s = getComputedStyle(el); return `${s.opacity}|${s.transform}`; }), { timeout: 5_000, message: `${path} settles` })
      .toMatch(/^1\|(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  }
  expect(errors, path).toEqual([]);
}

test('every signed-in route settles after its transition', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  for (const path of [
    '/', '/plan', '/nutrition', '/progress', '/settings',
    '/workout', '/workout-summary', '/shopping', '/checkin', '/update-plan', '/weekly-changes', '/profile', '/memory', '/paywall', '/preview',
    '/recipe/oats-and-berries', '/exercise/barbell-bench-press', '/history/30000000-0000-4000-8000-000000000001',
  ]) {
    await settles(page, path);
  }
  // The non-tab routes above (13 of them, a few may redirect) have the transition: the check really ran.
  expect(withTransition).toBeGreaterThanOrEqual(8);
});

test('the public routes settle too: legal page and the quiz', async ({ page }) => {
  await start(page, { fixedTime: false });
  for (const path of ['/legal/privacy', '/legal/terms', '/onboarding']) await settles(page, path);
});

test('opening a detail from a list moves in, and Go back moves out and settles', async ({ page }) => {
  await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/nutrition');
  await page.getByRole('button', { name: /Oats and berries/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/recipe\//);
  const t = page.getByTestId('screen-transition').filter({ visible: true }).first();
  await expect.poll(() => t.evaluate((el) => getComputedStyle(el).opacity), { timeout: 5_000 }).toBe('1');
  await page.getByRole('button', { name: 'Previous screen' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/nutrition/);
  await expect(page.getByText(en.home.nutritionTitle, { exact: true }).filter({ visible: true }).first()).toBeVisible();
});
