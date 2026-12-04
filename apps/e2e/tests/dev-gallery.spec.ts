import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { shown, signedInWithPlan } from '../support/app';

// #309: the component gallery is for developers. The E2E build is a production-style build without the flag, so the route goes to Today.
test('the component gallery is not in a production build: it goes to Today', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/dev-components');
  await expect(shown(page, en.home.title)).toBeVisible();
  await expect(page.getByTestId('gallery-dark')).toHaveCount(0);
});
