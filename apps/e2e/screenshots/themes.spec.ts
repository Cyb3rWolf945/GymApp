import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type Page, test } from '@playwright/test';
import { FIXED_NOW, openSettingsRow, signedInWithPlan, start } from '../support/app';
import { en } from '../../mobile/src/copy/en';

// T26 dark pass: Today, Workout and Plans in both themes (light and dark) for the PR screenshots.
const DIR = process.env.SHOTS_DIR ?? '/tmp/shots';
const SCREENS: [string, string][] = [['today', '/'], ['workout', '/workout'], ['plans', '/plan']];

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(700);
  const project = test.info().project.name;
  mkdirSync(join(DIR, project), { recursive: true });
  await page.screenshot({ path: join(DIR, project, `${name}.jpg`), type: 'jpeg', quality: 82 });
}

test('Today, Workout and Plans in light and dark', async ({ page }) => {
  await start(page);
  const backend = await signedInWithPlan(page);
  backend.state.history = FIXED_NOW;

  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/settings');
    await openSettingsRow(page, en.appearance.title);
    await page.getByRole('radio', { name: en.appearance.options[theme], exact: true }).click();
    for (const [name, path] of SCREENS) {
      await page.goto(path);
      await shot(page, `${name}-${theme}`);
    }
  }
});
