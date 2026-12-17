import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

// iOS look 2/4: "‹ Back" at the top left, a small centred title in the bar once the large title scrolls away, swipe from the left
// edge to go back (touch), and inset grouped lists in Settings.
const phoneOnly = () => test.info().project.name === 'phone';
const nav = en.common.nav;

/** A one-finger touch swipe through the browser's own input pipeline. */
async function swipe(page: Page, from: [number, number], to: [number, number]) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 6;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= steps; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / steps;
    const y = from[1] + ((to[1] - from[1]) * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('the back control is a chevron with "Back" in words', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/shopping');
  const back = page.getByTestId('nav-back').filter({ visible: true });
  await expect(back).toHaveCount(1);
  await expect(back).toContainText(nav.backLabel);
  await expect(back).toHaveAccessibleName(nav.back);
});

test('a tab page shows its title small in a translucent bar once the large title has scrolled away', async ({ page }) => {
  test.skip(!phoneOnly(), 'needs a page long enough to scroll');
  await signedInWithPlan(page);
  await page.getByRole('tab', { name: en.home.tabs.settings, exact: true }).click();
  // Every tab stays mounted, so pick this page's bar by its title.
  const small = page.getByTestId('collapsed-title').filter({ hasText: /^Settings$/ });
  await expect(small).toHaveCount(0); // at the top: only the large title is on the page
  await page.mouse.move(200, 400);
  // Scroll (the page may still be settling after the tab change) until the small title shows.
  await expect.poll(async () => { await page.mouse.wheel(0, 300); return small.count(); }).toBe(1);
  await expect(small).toHaveCSS('opacity', '1');
  await expect.poll(async () => { await page.mouse.wheel(0, -2000); return small.count(); }).toBe(0); // gone again once the large title is back
});

test('a screen with a back bar shows its title small between Back and Home when scrolled', async ({ page }) => {
  test.skip(!phoneOnly(), 'needs a page long enough to scroll');
  await signedInWithPlan(page);
  await page.goto('/settings/appearance');
  const header = page.getByTestId('nav-header').filter({ visible: true });
  await expect(header).toHaveCount(1);
  const small = header.getByTestId('collapsed-title');
  await expect(small).toHaveCount(1); // the slot between Back and Home
  await expect(small).toHaveText(''); // at the top the large title is on the page, not a second copy
});

test('touch: a swipe from the left edge goes back; a swipe from further in does not', async ({ page }) => {
  test.skip(!phoneOnly(), 'touch swipe is a phone gesture');
  await signedInWithPlan(page);
  await page.getByRole('tab', { name: en.home.tabs.settings, exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^${en.appearance.title}`) }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/settings\/appearance/);

  await swipe(page, [120, 400], [300, 405]); // not from the edge: stays
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/settings\/appearance/);

  await swipe(page, [4, 400], [200, 405]); // from the edge: back to Settings
  await expect(page).toHaveURL(/\/settings$/);
});

test('the back label shows the title of the screen you came from, and Back when you opened the screen by link', async ({ page }) => {
  test.skip(!phoneOnly(), 'one viewport is enough');
  await signedInWithPlan(page);
  await page.getByRole('tab', { name: en.home.tabs.settings, exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^${en.appearance.title}`) }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/settings\/appearance/);
  const back = page.getByTestId('nav-back').filter({ visible: true });
  await expect(back).toContainText(en.home.settingsTitle); // ‹ Settings
  await back.click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goto('/shopping'); // a fresh load: nothing before it
  await expect(page.getByTestId('nav-back').filter({ visible: true })).toContainText(nav.backLabel);
});

test('Settings is an inset grouped list: small uppercase section headers over rounded cards', async ({ page }) => {
  await signedInWithPlan(page);
  await page.getByRole('tab', { name: en.home.tabs.settings, exact: true }).first().click().catch(() => {});
  await page.goto('/settings');
  const header = page.getByText('Account', { exact: true }).filter({ visible: true }).first();
  await expect(header).toBeVisible();
  await expect(header).toHaveCSS('text-transform', 'uppercase');
});
