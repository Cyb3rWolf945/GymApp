import { expect, test } from '@playwright/test';
import { shown, signedInWithPlan } from '../support/app';

// #137: ticking a shopping item draws a line through it; unticking takes it away. (Reduced motion: at once.)
test('shopping: a ticked item has a line through it, an unticked one has none', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/shopping');
  await expect(shown(page, 'Rolled oats')).toBeVisible();
  const row = page.getByRole('checkbox', { name: /^Rolled oats/ }).filter({ visible: true }).first();
  const line = row.getByTestId('strike-line');
  await expect(line).toHaveCSS('opacity', '0');
  await row.click();
  await expect(line).toHaveCSS('opacity', '1');
  await expect(row).toHaveAttribute('aria-checked', 'true');
  await row.click();
  await expect(line).toHaveCSS('opacity', '0');
});
