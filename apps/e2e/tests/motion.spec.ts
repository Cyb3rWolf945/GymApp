import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, chip, shown, signedInWithPlan, start } from '../support/app';
import { ownViewports } from '../support/projects';

// The one place animation is on: every other spec runs with reduced motion (playwright.config.ts) so nothing is
// caught mid-transition. Here the OS setting is "no preference".
ownViewports();
test.use({ reducedMotion: 'no-preference' });

const o = en.onboarding.steps;

async function atGoalStep(page: Page) {
  const backend = await start(page, { fixedTime: false });
  await page.goto('/onboarding/goal');
  await button(page, en.tracking.reject).click();
  await expect(chip(page, o.goal.options.recomp)).toBeVisible();
  return backend;
}

/** The opacity the element is drawn with right now (its own times its parents'), or 0 when it is not on screen. */
const opacityNow = (page: Page, text: string) =>
  page.evaluate((t) => {
    const el = Array.from(document.querySelectorAll('div, h1')).find((d) => d.children.length === 0 && d.textContent === t);
    if (!el) return 0;
    let o = 1;
    for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  }, text);

/**
 * Ends fully visible. This waits for it instead of reading the value once at the end of a fixed window: on a busy machine
 * (CI, a slow phone) the screen mounts late, and the 250 ms fade then ends after the window, though nothing is wrong.
 */
const endsVisible = (page: Page, text: string) => expect.poll(() => opacityNow(page, text), { timeout: 5_000 }).toBe(1);

/** The lowest opacity the element (and its parents) had over the next `ms`: below 1 means it was animating in. */
const lowestOpacity = (page: Page, text: string, ms = 700) =>
  page.evaluate(
    ([t, span]) =>
      new Promise<{ min: number; final: number; moved: boolean }>((resolve) => {
        const started = performance.now();
        let min = 1;
        let moved = false;
        const effective = (el: Element | null) => {
          let o = 1;
          for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
          return o;
        };
        const tick = () => {
          const el = Array.from(document.querySelectorAll('div, h1')).find((d) => d.children.length === 0 && d.textContent === t) ?? null;
          if (el) {
            min = Math.min(min, effective(el));
            for (let n: Element | null = el; n; n = n.parentElement) {
              const tr = getComputedStyle(n).transform;
              if (tr && tr !== 'none' && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(tr)) moved = true;
            }
          }
          if (performance.now() - started < (span as number)) requestAnimationFrame(tick);
          else resolve({ min, final: effective(el), moved });
        };
        requestAnimationFrame(tick);
      }),
    [text, ms] as const,
  );

test('a step fades and slides in, and settles fully visible', async ({ page }) => {
  await atGoalStep(page);
  await chip(page, o.goal.options.recomp).click();
  const seen = lowestOpacity(page, o.basics.title);
  await button(page, en.common.continue).click();
  const { min, moved } = await seen;
  expect(min, 'the title started faded').toBeLessThan(0.9);
  expect(moved, 'and travelled sideways').toBe(true);
  await endsVisible(page, o.basics.title); // and ends fully visible
});

test('going back enters from the other side', async ({ page }) => {
  await atGoalStep(page);
  await chip(page, o.goal.options.recomp).click();
  await button(page, en.common.continue).click();
  await expect(page.getByText(o.basics.title, { exact: true }).first()).toBeVisible();
  // Back on the goal step the answer is kept, so its title is the coach's reaction to it (onboarding redesign).
  const seen = lowestOpacity(page, en.onboarding.reactions.goal.recomp);
  await button(page, en.common.back).click();
  await seen;
  await endsVisible(page, en.onboarding.reactions.goal.recomp);
  await expect(page).toHaveURL(/\/onboarding\/goal/);
});

test('a double tap on Continue moves one step, once', async ({ page }) => {
  const backend = await atGoalStep(page);
  await chip(page, o.goal.options.recomp).click();
  await button(page, en.common.continue).dblclick();
  await expect(page).toHaveURL(/\/onboarding\/basics/);
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/\/onboarding\/basics/); // not two steps on
  const completed = backend.writesTo('/track-event').filter((w) => (w.body as { name?: string })?.name === 'onboarding_step_completed');
  expect(completed).toHaveLength(1);
});

test('Continue with nothing chosen shakes and the message fades in; the step stays', async ({ page }) => {
  await atGoalStep(page);
  const seen = lowestOpacity(page, en.onboarding.fieldErrors.goalType.missing, 600);
  await button(page, en.common.continue).click();
  await expect(page.getByRole('alert').filter({ hasText: en.onboarding.fieldErrors.goalType.missing })).toBeVisible();
  const { min } = await seen;
  expect(min, 'the message faded in').toBeLessThan(0.9);
  await endsVisible(page, en.onboarding.fieldErrors.goalType.missing);
  await expect(page).toHaveURL(/\/onboarding\/goal/);
  // Choosing something clears the way: Continue now moves on.
  await chip(page, o.goal.options.recomp).click();
  await button(page, en.common.continue).click();
  await expect(page).toHaveURL(/\/onboarding\/basics/);
});

test('the progress bar moves to the new step', async ({ page }) => {
  await atGoalStep(page);
  const bar = page.getByRole('progressbar').first();
  const before = Number(await bar.getAttribute('aria-valuenow'));
  await chip(page, o.goal.options.recomp).click();
  await button(page, en.common.continue).click();
  await expect.poll(async () => Number(await bar.getAttribute('aria-valuenow'))).toBe(before + 1);
});

test('a chosen option is marked as chosen', async ({ page }) => {
  // Sex is a segmented control since the onboarding redesign (no check mark): the chosen segment is checked.
  await atGoalStep(page);
  await chip(page, o.goal.options.recomp).click();
  await button(page, en.common.continue).click();
  const c = chip(page, o.basics.sex.male);
  await expect(c).toHaveAttribute('aria-checked', 'false');
  await c.click();
  await expect(c).toHaveAttribute('aria-checked', 'true');
});

test('a chosen card is filled with the violet tint (no outlines)', async ({ page }) => {
  await atGoalStep(page);
  const card = chip(page, o.goal.options.recomp);
  const fill = () => card.locator('div').first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await fill()).not.toBe('rgb(51, 43, 107)');
  await card.click();
  await expect.poll(fill).toBe('rgb(51, 43, 107)'); // palettes.dark.violetTint
});

test('switching tabs cross-fades the new screen in', async ({ page }) => {
  await signedInWithPlan(page, { fixedTime: false });
  await expect(shown(page, en.home.title)).toBeVisible();
  const seen = lowestOpacity(page, en.home.planTitle, 700);
  await page.getByRole('tab', { name: en.home.tabs.plan, exact: true }).click();
  const { min } = await seen;
  expect(min, 'the Plan screen faded in').toBeLessThan(0.9);
  await endsVisible(page, en.home.planTitle);
});

/** How far down the element is drawn (px; 0 = at rest): the sixth number of its transform matrix. */
const offsetOf = (page: Page, label: string) =>
  page.evaluate((name) => {
    const el = Array.from(document.querySelectorAll('[role="button"]')).find((b) => b.getAttribute('aria-label') === name);
    const m = el ? getComputedStyle(el).transform.match(/matrix\(([^)]+)\)/) : null;
    return m ? Number(m[1].split(',')[5]) : 0;
  }, label);

test('a pressed button sinks into its shadow, and comes back when let go', async ({ page }) => {
  await atGoalStep(page);
  await chip(page, o.goal.options.recomp).click();
  const target = button(page, en.common.continue);
  const shadow = () => target.evaluate((e) => getComputedStyle(e).boxShadow);
  expect(await shadow()).toContain('0px 4px');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect.poll(() => offsetOf(page, en.common.continue), 'sinks by the shadow height').toBe(4);
  expect(await shadow()).toContain('0px 0px');
  await page.mouse.move(box.x + box.width / 2, box.y - 40); // slide off so releasing does not press it
  await page.mouse.up();
  await expect.poll(() => offsetOf(page, en.common.continue), 'comes back').toBe(0);
});

/** A list row (a ListItem): its layout and its press scale, read from the element inside the press target. */
async function pressRow(page: Page, name: RegExp) {
  const row = page.getByTestId('muscles-worked-list').filter({ visible: true }).first().getByRole('button', { name }).first();
  await row.waitFor();
  const layout = await row.evaluate((el) => {
    const inner = el.firstElementChild as HTMLElement;
    const cs = getComputedStyle(inner);
    return { height: inner.getBoundingClientRect().height, direction: cs.flexDirection, border: cs.borderBottomWidth };
  });
  const scale = () =>
    row.evaluate((el) => {
      const m = getComputedStyle(el.firstElementChild as HTMLElement).transform.match(/matrix\(([^,]+),/);
      return m ? Number(m[1]) : 1;
    });
  await row.scrollIntoViewIfNeeded(); // the list sits low on Progress: press where it is on screen
  const box = (await row.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  return { layout, scale, release: async () => { await page.mouse.move(box.x + box.width / 2, box.y - 80); await page.mouse.up(); } };
}

test('a list row keeps its layout and springs in a touch when pressed', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  await page.goto('/progress'); // the "muscles worked" list is made of list rows (Plan is a week of day cards since the redesign)
  const r = await pressRow(page, /^Quadriceps/);
  expect(r.layout.height, 'min height of a row').toBeGreaterThanOrEqual(56);
  expect(r.layout.direction).toBe('row');
  expect(r.layout.border).toBe('1px');
  await expect.poll(r.scale, 'shrinks while pressed').toBeLessThan(0.999);
  expect(await r.scale()).toBeGreaterThan(0.95); // a touch, not a collapse
  await r.release();
  await expect.poll(r.scale, 'springs back').toBeGreaterThan(0.999);
});

test('the plan reveal celebrates once, with confetti that never blocks taps', async ({ page }) => {
  await signedInWithPlan(page, { fixedTime: false });
  await page.goto('/preview');
  const burst = page.getByTestId('celebration');
  await expect(burst).toHaveCount(1);
  await expect(burst).toHaveCSS('pointer-events', 'none');
  await expect(page.getByText(en.plan.preview.title, { exact: true })).toBeVisible();
});

test.describe('reduced motion', () => {
  test('the plan reveal has no confetti', async ({ page }) => {
    await signedInWithPlan(page);
    await page.goto('/preview');
    await expect(page.getByText(en.plan.preview.title, { exact: true })).toBeVisible();
    await expect(page.getByTestId('celebration')).toHaveCount(0);
  });

  test.use({ reducedMotion: 'reduce' });

  test('a pressed button does not move, and switching tabs does not fade', async ({ page }) => {
    await atGoalStep(page);
    await chip(page, o.goal.options.recomp).click();
    const box = (await button(page, en.common.continue).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    expect(await offsetOf(page, en.common.continue)).toBe(0);
    await page.mouse.move(box.x + box.width / 2, box.y - 40);
    await page.mouse.up();
  });

  test('a list row keeps its layout and does not move when pressed', async ({ page }) => {
    const backend = await signedInWithPlan(page, { fixedTime: false }); // the history is dated now: keep the real clock
    backend.state.history = new Date();
    await page.goto('/progress');
    const r = await pressRow(page, /^Quadriceps/);
    expect(r.layout.height).toBeGreaterThanOrEqual(56);
    expect(r.layout.direction).toBe('row');
    await page.waitForTimeout(300);
    expect(await r.scale()).toBe(1);
    await r.release();
  });

  test('switching tabs shows the new screen at once', async ({ page }) => {
    await signedInWithPlan(page);
    await expect(shown(page, en.home.title)).toBeVisible();
    const seen = lowestOpacity(page, en.home.planTitle, 500);
    await page.getByRole('tab', { name: en.home.tabs.plan, exact: true }).click();
    const { min } = await seen;
    expect(min, 'no fade').toBeGreaterThan(0.99);
  });

  test('nothing animates: content is fully visible at once, even with the clock frozen', async ({ page }) => {
    await start(page); // frozen clock: any animation would stay stuck at its first frame
    await page.goto('/onboarding/goal');
    await button(page, en.tracking.reject).click();
    await chip(page, o.goal.options.recomp).click();
    // Playwright counts opacity 0 as visible, so check the real, combined opacity of the title, a chip and the progress bar.
    const opacity = (text: string) =>
      page.evaluate((t) => {
        const el = Array.from(document.querySelectorAll('div, h1')).find((d) => d.children.length === 0 && d.textContent === t) ?? null;
        let value = 1;
        for (let n: Element | null = el; n; n = n.parentElement) value *= Number(getComputedStyle(n).opacity);
        return el ? value : -1;
      }, text);
    // Once a goal is chosen the title is the coach's reaction (onboarding redesign).
    expect(await opacity(en.onboarding.reactions.goal.recomp)).toBe(1);
    expect(await opacity(o.goal.options.recomp)).toBe(1);
    // The card is already in its chosen colours (no fade between states).
    const fill = await chip(page, o.goal.options.recomp).locator('div').first().evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(fill).toBe('rgb(51, 43, 107)'); // palettes.dark.violetTint
    await button(page, en.common.continue).click();
    await expect(page).toHaveURL(/\/onboarding\/basics/); // no pulse delay, no slide
    expect(await opacity(o.basics.title)).toBe(1);
  });
});
