import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, openSettingsRow, shown, signedInWithPlan } from '../support/app';

// #283: Settings opens with four summary tiles, and its links are grouped rows.
const s = en.home.summary;

test('Settings: the summary tiles and the grouped link rows', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/settings');
  for (const label of [s.workouts, s.average, s.plan, s.subscription]) await expect(shown(page, label)).toBeVisible();
  await expect(shown(page, s.tiers.pro)).toBeVisible(); // the fake backend grants Pro
  await expect(shown(page, s.promoTitle)).toHaveCount(0); // a paying user sees no offer
  await button(page, en.home.profile.link).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/profile/);
});

test('Settings: someone without a plan sees Free and a plain offer to see the plans', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.entitled = false;
  await page.goto('/settings');
  await expect(shown(page, s.tiers.none)).toBeVisible();
  await expect(shown(page, s.promoTitle)).toBeVisible();
  await expect(shown(page, s.promoBody(7))).toBeVisible();
  // No countdowns or pressure in the offer.
  await expect(page.getByText(/last chance|hurry|only today|expires|ends in/i)).toHaveCount(0);
  await button(page, s.promoCta).click();
  await expect(page).toHaveURL(/\/paywall/);
});

test('Settings: each setting is a row with its value; the controls are on its own screen', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/settings');
  await expect(page.getByRole('button', { name: `${en.appearance.title}: ${en.appearance.options.system}` }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`^${en.plateSettings.title}: 20 kg`) }).filter({ visible: true }).first()).toBeVisible();
  // The theme cards are now inline in Settings (as in the mockup), and the old row still opens the full page.
  await expect(page.getByRole('radio', { name: `${en.appearance.options.light} theme` })).toBeVisible();
  await openSettingsRow(page, en.appearance.title);
  await page.getByRole('radio', { name: en.appearance.options.light, exact: true }).click();
  await page.goBack();
  await expect(page.getByRole('button', { name: `${en.appearance.title}: ${en.appearance.options.light}` }).filter({ visible: true }).first()).toBeVisible();
});
