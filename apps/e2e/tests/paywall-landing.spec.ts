import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

const c = en.paywall.compare;

test('the paywall compares Basic, Pro and Elite, a row per feature, readable as sentences', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/paywall');
  await expect(shown(page, en.paywall.title)).toBeVisible();
  const table = page.getByTestId('plan-comparison').filter({ visible: true }).first();
  await expect(table).toBeVisible();
  await expect(table.getByText(c.title, { exact: true })).toBeVisible();
  const rows = table.getByTestId('compare-row');
  await expect(rows).toHaveCount(c.rows.length);
  for (const row of c.rows) {
    const r = table.getByTestId('compare-row').filter({ hasText: row.label }).first();
    await expect(r).toBeVisible();
    expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  // Each row says the same thing in words: Meal plan is Pro and Elite only.
  await expect(table.getByTestId('compare-row').filter({ hasText: 'Meal plan and recipes' }).first()).toHaveAttribute(
    'aria-label',
    `Meal plan and recipes: Basic ${c.notIncluded}, Pro ${c.included}, Elite ${c.included}`,
  );
  await expect(table.getByTestId('compare-row').filter({ hasText: 'Plan generation' }).first()).toHaveAttribute('aria-label', /Basic 1 a month, Pro Any time, Elite Any time, priority/);
  // The plan cards are still there and selectable.
  // The plan cards only: the currency switch is its own radio group.
  await expect(page.getByRole('radiogroup', { name: en.paywall.title }).getByRole('radio').filter({ visible: true })).toHaveCount(3);
});
