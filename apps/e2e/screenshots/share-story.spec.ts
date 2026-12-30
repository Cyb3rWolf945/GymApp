import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan, logSetButton } from '../support/app';

// Saves the generated story image for the PR: `npx playwright test --config playwright.shots.config.ts share-story`.
test('story image', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = new Date();
  await button(page, en.home.startWorkout).click();
  for (let i = 0; i < 3; i++) {
    if (i === 0) for (let k = 0; k < 40; k++) await button(page, 'Increase Weight').click();
    await logSetButton(page).click();
    const skip = button(page, en.workout.skipRest);
    if (await skip.isVisible().catch(() => false)) await skip.click();
  }
  await button(page, en.workout.finish).first().click();
  await expect(page).toHaveURL(/\/workout-summary/);
  const download = page.waitForEvent('download');
  await button(page, en.workout.summary.share).click();
  await (await download).saveAs('../../docs/design/share-story/after.png');
});
