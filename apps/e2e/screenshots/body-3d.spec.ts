import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from '@playwright/test';
import { signedInWithPlan } from '../support/app';

// Shots for the 3D body PR: the hero in 3D (dark and light) and the flat fallback.
const DIR = process.env.SHOTS_DIR ?? '/tmp/shots';

for (const [name, scheme, flat] of [['3d-dark', 'dark', false], ['3d-light', 'light', false], ['flat-dark', 'dark', true]] as const) {
  test(`hero ${name}`, async ({ page }) => {
    await page.addInitScript((s) => localStorage.setItem('fuelift.theme', s), scheme);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
    const backend = await signedInWithPlan(page, { fixedTime: false });
    backend.state.history = new Date();
    await page.goto(flat ? '/progress?map=2d' : '/progress');
    const hero = page.getByTestId('body-hero').filter({ visible: true }).first();
    await hero.waitFor();
    await page.waitForTimeout(2500);
    const project = test.info().project.name;
    mkdirSync(join(DIR, project), { recursive: true });
    await hero.screenshot({ path: join(DIR, project, `hero-${name}.png`) });
  });
}
