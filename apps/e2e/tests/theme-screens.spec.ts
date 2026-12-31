import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { palettes } from '../../mobile/src/theme/tokens';
import { button, shown, signedInWithPlan } from '../support/app';

// #365: Today, Workout and Community in both themes. Each case checks the screen draws with that theme's palette and
// saves a screenshot as a test artifact (no pixel baselines: fonts differ between machines, so they would flake).
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const pageColour = (page: import('@playwright/test').Page) =>
  page.evaluate(() => ({ scheme: document.documentElement.dataset.scheme, bg: getComputedStyle(document.documentElement).backgroundColor }));

const SCREENS = [
  { name: 'today', path: '/', ready: (page: import('@playwright/test').Page) => button(page, en.home.startWorkout) },
  { name: 'workout', path: '/', start: true, ready: (page: import('@playwright/test').Page) => button(page, 'Increase Weight').filter({ visible: true }).first() },
  { name: 'community', path: '/community', ready: (page: import('@playwright/test').Page) => shown(page, en.community.title) },
] as { name: string; path: string; start?: boolean; ready: (page: import('@playwright/test').Page) => import('@playwright/test').Locator }[];

for (const scheme of ['light', 'dark'] as const) {
  for (const s of SCREENS) {
    test(`${s.name} in ${scheme}`, async ({ page }, info) => {
      test.skip(info.project.name === 'tablet', 'phone and desktop are enough for the theme pass');
      await signedInWithPlan(page);
      await page.emulateMedia({ colorScheme: scheme }); // Auto (the default) follows the OS
      await page.goto(s.path);
      if (s.start) await button(page, en.home.startWorkout).click(); // the logger opens from Today
      await expect(s.ready(page)).toBeVisible();
      await expect.poll(() => pageColour(page)).toEqual({ scheme, bg: rgb(palettes[scheme].background) });
      await page.screenshot({ path: info.outputPath(`${s.name}-${scheme}.png`), fullPage: true });
    });
  }
}
