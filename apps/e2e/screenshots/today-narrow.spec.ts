import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

// Today at 600 px (#186). SHOT_NAME picks the file: before / after.
const DIR = process.env.SHOTS_DIR ?? '/tmp/shots';

test('today at 600 px', async ({ page }) => {
  await signedInWithPlan(page);
  await page.setViewportSize({ width: 600, height: 1100 });
  await page.getByText(en.home.mealsTitle, { exact: true }).filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(700);
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: join(DIR, `${process.env.SHOT_NAME ?? 'after'}.jpg`), type: 'jpeg', quality: 80 });
});
