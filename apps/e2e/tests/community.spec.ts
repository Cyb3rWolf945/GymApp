import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

const t = en.community;

const tab = (page: import('@playwright/test').Page, label: string) => page.getByRole('radio', { name: label, exact: true });

test('community: open from Today, switch tabs, react with Me too, undo, and share a win', async ({ page }) => {
  await signedInWithPlan(page);

  await page.getByRole('button', { name: new RegExp(en.home.communityStrip.title) }).click();
  await expect(page).toHaveURL(/\/community/);
  await expect(shown(page, t.title)).toBeVisible();

  await expect(shown(page, t.intros.like_you)).toBeVisible();
  await tab(page, t.tabs.everyone).click();
  await expect(shown(page, t.intros.everyone)).toBeVisible();
  await tab(page, t.tabs.comebacks).click();
  await expect(shown(page, t.intros.comebacks)).toBeVisible();
  await tab(page, t.tabs.firsts).click();
  await expect(shown(page, t.intros.firsts)).toBeVisible();
  await tab(page, t.tabs.everyone).click();
  await expect(shown(page, t.intros.everyone)).toBeVisible();

  const meToo = page.getByRole('button', { name: new RegExp(`^${t.reactions.me_too} `) }).first();
  const before = await meToo.getAttribute('aria-label');
  await meToo.click();
  await expect(shown(page, t.meTooToastDetail)).toBeVisible();
  await expect(meToo).toHaveAttribute('aria-pressed', 'true');
  await expect(meToo).not.toHaveAttribute('aria-label', before ?? '');

  await button(page, en.home.missed.undo).click();
  await expect(meToo).toHaveAttribute('aria-pressed', 'false');

  await button(page, t.shareCta).click();
  await expect(shown(page, t.shareSheet.title)).toBeVisible();
  await page.getByLabel(t.shareSheet.winLabel).fill('Bench 65 kg × 8');
  await page.getByLabel(t.shareSheet.noteLabel).fill('Felt strong today.');
  await button(page, t.shareSheet.postCta).click();
  await expect(shown(page, 'Bench 65 kg × 8')).toBeVisible();
});
