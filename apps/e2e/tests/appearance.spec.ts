import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { palettes } from '../../mobile/src/theme/tokens';
import { button, openSettingsRow, shown, signedInWithPlan } from '../support/app';

const a = en.appearance;
const state = (page: Page) =>
  page.evaluate(() => ({ scheme: document.documentElement.dataset.scheme, bg: getComputedStyle(document.documentElement).backgroundColor }));
// The page colour comes from the tokens, so a palette change does not need touching here.
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const DARK = { scheme: 'dark', bg: rgb(palettes.dark.background) }; // #141226
const LIGHT = { scheme: 'light', bg: rgb(palettes.light.background) }; // #F5F3FF
// T26: the appearance options are radio cards (Light, Dark, Auto), not chips anymore.
const card = (page: Page, label: string) => page.getByRole('radio', { name: label, exact: true });

test('Auto is the default and follows the OS live, without a reload', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/settings');
  await openSettingsRow(page, a.title);
  await expect(shown(page, a.title)).toBeVisible();
  await expect(card(page, a.options.system)).toBeChecked();
  expect(await state(page)).toEqual(DARK); // the test browser is dark

  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => state(page)).toEqual(LIGHT);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => state(page)).toEqual(DARK);
});

test('Light and Dark override the OS, apply at once and are still there after a reload', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/settings');
  await openSettingsRow(page, a.title);
  await card(page, a.options.light).click();
  await expect.poll(() => state(page)).toEqual(LIGHT);

  await page.reload();
  await expect(shown(page, a.title)).toBeVisible();
  await expect(card(page, a.options.light)).toBeChecked();
  expect(await state(page)).toEqual(LIGHT);

  // Dark wins over a light OS.
  await card(page, a.options.dark).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => state(page)).toEqual(DARK);

  // Back to Auto: the (light) OS decides again.
  await card(page, a.options.system).click();
  await expect.poll(() => state(page)).toEqual(LIGHT);
});

test('picking a theme applies the palette and shows the coach toast', async ({ page }) => {
  await signedInWithPlan(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  await openSettingsRow(page, a.title);

  await card(page, a.options.dark).click();
  await expect.poll(() => state(page)).toEqual(DARK);
  await expect(page.evaluate(() => document.documentElement.style.backgroundColor)).resolves.toBe('rgb(20, 18, 38)'); // #141226
  await expect(shown(page, a.toast.dark)).toBeVisible();

  await card(page, a.options.light).click();
  await expect.poll(() => state(page)).toEqual(LIGHT);
  await expect(page.evaluate(() => document.documentElement.style.backgroundColor)).resolves.toBe('rgb(245, 243, 255)'); // #F5F3FF
  await expect(shown(page, a.toast.light)).toBeVisible();

  await card(page, a.options.system).click();
  await expect(shown(page, a.toast.system)).toBeVisible();
});

test('the main screens draw with the light palette (text and the active tab use the light colours, not the dark ones)', async ({ page }) => {
  await signedInWithPlan(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  // Wait for the screen itself: the tab bar's "Today" is on screen before the plan has loaded.
  await expect(button(page, en.home.startWorkout)).toBeVisible();
  // A card heading is in the text colour (Today's own title sits white on the violet header), the active tab label in the accent (the light palette's, not the dark one's).
  // Told apart by being inside a tab or not, not by their order on the page (it differs between phone and desktop).
  const colors = await page.evaluate((texts: string[]) => {
    const out: { tab: boolean; color: string }[] = [];
    for (const el of Array.from(document.querySelectorAll('div, h1'))) {
      if (el.children.length !== 0 || !texts.includes(el.textContent ?? '') || el.getBoundingClientRect().height === 0) continue;
      out.push({ tab: !!el.closest('[role="tab"]'), color: getComputedStyle(el).color });
    }
    return out;
  }, [en.home.title, en.home.mealsTitle]);
  expect(colors.filter((c) => !c.tab).map((c) => c.color)).toContain('rgb(29, 26, 51)'); // palettes.light.text
  expect(colors.filter((c) => c.tab).map((c) => c.color)).toContain('rgb(75, 50, 201)'); // palettes.light.accentText (the dark one is the lime, rgb(198, 244, 50))
});
