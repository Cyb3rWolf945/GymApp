import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { FIXED_NOW, signedInWithPlan } from '../support/app';
import { ownViewports } from '../support/projects';
import { palettes } from '../../mobile/src/theme/tokens';

/** The light page colour as the browser reports it, from the tokens. */
const lightBg = `rgb(${[1, 3, 5].map((i) => parseInt(palettes.light.background.slice(i, i + 2), 16)).join(', ')})`;

// The tabs every width has. Settings is a tab only in the sidebar; on a phone it opens from Today.
const TABS = [en.home.tabs.today, en.home.tabs.plan, en.home.tabs.nutrition, en.home.tabs.progress];
const WIDTHS = [320, 390, 600, 768, 1024, 1366, 1920];

const openTab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
/** The page must not scroll sideways: nothing wider than the window. */
const overflowX = (page: Page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);

ownViewports();

test.describe('responsive main tabs', () => {
  test('no horizontal scrolling on any tab from 320 to 1920 px', async ({ page }) => {
    await signedInWithPlan(page);
    for (const tab of TABS) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await openTab(page, tab);
        await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true');
        await page.waitForTimeout(150);
        expect(await overflowX(page), `${tab} at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('side bar: every tab item is the same full width', async ({ page }) => {
    await signedInWithPlan(page);
    for (const width of [600, 768, 1366]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(200);
      const widths = await Promise.all(
        TABS.map(async (tab) => {
          const box = await page.getByRole('tab', { name: tab, exact: true }).boundingBox();
          return box ? Math.round(box.width) : 0;
        }),
      );
      expect(widths.every((w) => w > 0), `all tabs visible at ${width}px`).toBe(true);
      expect(new Set(widths).size, `tab widths equal at ${width}px: ${widths}`).toBe(1);
    }
  });

  test('Today: workout and meals are side by side from 700 px, stacked below', async ({ page }) => {
    await signedInWithPlan(page);
    const workout = page.getByText(en.home.startWorkout, { exact: true }).filter({ visible: true }).first();
    const meals = page.getByText(en.home.mealsTitle, { exact: true }).filter({ visible: true }).first();
    await page.setViewportSize({ width: 390, height: 900 });
    await expect(workout).toBeVisible();
    const phone = { w: (await workout.boundingBox())!, m: (await meals.boundingBox())! };
    expect(phone.m.y, 'phone: meals below the workout').toBeGreaterThan(phone.w.y);

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect.poll(async () => Math.abs((await meals.boundingBox())!.y - (await page.getByText(en.home.workoutMeta(2, 15), { exact: false }).filter({ visible: true }).first().boundingBox())!.y)).toBeLessThanOrEqual(100); // same row: the two cards start at the top (the redesigned workout card has a taller header)
    expect((await meals.boundingBox())!.x, 'desktop: meals to the right of the workout').toBeGreaterThan((await workout.boundingBox())!.x + 100);
  });

  test('Today: no word or number breaks across lines at 600 to 680 px', async ({ page }) => {
    await signedInWithPlan(page);
    for (const width of [600, 640, 680]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByText(en.home.mealsTitle, { exact: true }).filter({ visible: true }).first()).toBeVisible();
      await page.waitForTimeout(300);
      // Every word of 5+ letters or digits on a visible text node must sit on one line.
      const broken = await page.evaluate(() => {
        const out: string[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const text = n.textContent ?? '';
          for (const m of text.matchAll(/[\p{L}\p{N}]{5,}/gu)) {
            const r = document.createRange();
            r.setStart(n, m.index!);
            r.setEnd(n, m.index! + m[0].length);
            const tops = new Set(Array.from(r.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top / 4)));
            if (tops.size > 1) out.push(m[0]);
          }
        }
        return out;
      });
      expect(broken, `broken words at ${width}px`).toEqual([]);
    }
  });

  test('Exercise screen: "Swap exercise" is a bottom sheet on phones and a capped, centred dialog on desktop', async ({ page }) => {
    await signedInWithPlan(page);
    // "Swap exercise" lives on the exercise screen (E-51). Plan is a week of day cards since the redesign: open it directly.
    await page.goto('/exercise/barbell-bench-press?day=0');
    await expect(page).toHaveURL(/\/exercise\/barbell-bench-press/);
    const close = page.getByRole('button', { name: en.common.close, exact: true });
    const swap = page.getByRole('button', { name: en.exercise.swapShort, exact: true }).filter({ visible: true }).first();
    const heading = () => page.getByText(en.home.swap.body, { exact: true }).filter({ visible: true }).first();

    await page.setViewportSize({ width: 390, height: 844 });
    await swap.click();
    await expect(heading()).toBeVisible();
    expect((await heading().boundingBox())!.y, 'phone: sheet content sits low on the screen').toBeGreaterThan(844 / 3);
    await close.click({ force: true });
    await expect(heading()).toBeHidden();

    await page.setViewportSize({ width: 1366, height: 900 });
    await swap.click();
    await expect(heading()).toBeVisible();
    // Measured once the dialog has stopped moving (it fades in), never from a single early reading.
    const geometry = async () => {
      const box = await heading().boundingBox();
      return box ? { width: box.width, centre: box.x + box.width / 2, top: box.y } : null;
    };
    await expect.poll(async () => (await geometry())?.width ?? 9999, 'desktop: dialog is capped').toBeLessThanOrEqual(520);
    await expect.poll(async () => Math.abs(((await geometry())?.centre ?? 0) - 1366 / 2), 'desktop: horizontally centred').toBeLessThan(60);
    await expect.poll(async () => (await geometry())?.top ?? 9999, 'desktop: not stuck to the bottom').toBeLessThan(900 / 2);
  });

  test('Progress: the chart redraws at the new width', async ({ page }) => {
    const backend = await signedInWithPlan(page);
    backend.state.history = FIXED_NOW; // weigh-ins from the last weeks, so there is a chart to measure
    await openTab(page, en.home.tabs.progress);
    // Found by its accessible name, not by position: "the first visible image" can be a different element after a resize.
    const chart = page.getByRole('img', { name: /Line chart of your 7-day average weight/ });
    const width = async () => (await chart.boundingBox())?.width ?? 0;

    await page.setViewportSize({ width: 390, height: 900 });
    await expect(chart).toBeVisible();
    await expect.poll(width).toBeGreaterThan(100);
    const narrow = await width();

    await page.setViewportSize({ width: 1366, height: 900 });
    await expect.poll(width).toBeGreaterThan(narrow + 100);
  });
});

// E-57: the same sweep with the OS (and so Appearance: System) in light mode, one route per tab.
test.describe('responsive main tabs in light mode', () => {
  test.use({ colorScheme: 'light' });
  const scheme = (page: Page) => page.evaluate(() => ({ scheme: document.documentElement.dataset.scheme, bg: getComputedStyle(document.documentElement).backgroundColor }));

  test('every tab draws in the light theme, with no horizontal scrolling at phone, tablet and desktop widths', async ({ page }) => {
    await signedInWithPlan(page);
    for (const tab of TABS) {
      for (const width of [390, 768, 1366]) {
        await page.setViewportSize({ width, height: 900 });
        await openTab(page, tab);
        await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true');
        await page.waitForTimeout(100);
        expect(await overflowX(page), `${tab} at ${width}px`).toBeLessThanOrEqual(0);
      }
      expect(await scheme(page), tab).toEqual({ scheme: 'light', bg: lightBg });
    }
  });
});
