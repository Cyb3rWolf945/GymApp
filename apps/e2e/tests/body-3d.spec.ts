import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

// #193: the 3D body at the top of Progress, and the muscle list it falls back to.
const h = en.home.progress.hero;

async function progress(page: Page, { history = true, motion = false, flat = false, profile = null as Record<string, unknown> | null } = {}) {
  if (motion) await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const backend = await signedInWithPlan(page, { fixedTime: false });
  if (history) backend.state.history = new Date();
  if (profile) backend.state.profile = { user_id: '00000000-0000-4000-8000-0000000000e2', ...profile };
  // With motion the test drives the 3D body, so a slow runner must not swap it for the list half way.
  await page.goto(flat ? '/progress?map=2d' : motion ? '/progress?map=3d' : '/progress');
  await expect(page.getByTestId('body-hero').filter({ visible: true }).first()).toBeVisible();
  return errors;
}

const hero = (page: Page) => page.getByTestId('body-hero').filter({ visible: true }).first();

test('the hero is the first card on Progress, with the key and the strongest areas', async ({ page }) => {
  await progress(page);
  await expect(hero(page).getByText(h.title, { exact: true })).toBeVisible();
  await expect(hero(page).getByTestId('development-top')).toHaveText(/^Your strongest areas: .+/);
  await expect(hero(page).getByTestId('development-room')).toHaveText(/^Room to grow: .+/);
  await expect(hero(page).getByTestId('development-legend')).toContainText(h.legendLeast);
  await expect(hero(page).getByTestId('development-legend')).toContainText(h.legendMost);
  // It sits above the weight chart.
  const heroBox = (await hero(page).boundingBox())!;
  const weight = (await page.getByText(en.home.progress.weightTitle, { exact: true }).filter({ visible: true }).first().boundingBox())!;
  expect(heroBox.y).toBeLessThan(weight.y);
});

test('with no history there is an empty state, not a fake body', async ({ page }) => {
  await progress(page, { history: false });
  await expect(hero(page).getByText(h.empty)).toBeVisible();
  await expect(page.getByTestId('body-3d')).toHaveCount(0);
  await expect(hero(page).getByTestId('development-top')).toHaveCount(0);
});

test('without 3D (?map=2d): a list of muscles with the same colours, and tapping one opens its sheet', async ({ page }) => {
  await progress(page, { flat: true, motion: true });
  await expect(page.getByTestId('body-3d')).toHaveCount(0);
  const map = hero(page).getByTestId('development-list');
  await expect(map).toBeVisible();
  await map.getByRole('button', { name: /Pectoralis major/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Pectoralis major' })).toBeVisible();
});

test('reduced motion also gives the muscle list (no auto-rotate)', async ({ page }) => {
  await progress(page); // the suite runs with reduced motion on
  await expect(page.getByTestId('body-3d')).toHaveCount(0);
  await expect(hero(page).getByTestId('development-list')).toBeVisible();
});

test('the 3D body (or, where this browser cannot draw it, the muscle list) shows with no console errors; Front and Back turn it, Reset brings it back', async ({ page }) => {
  const errors = await progress(page, { motion: true });
  const canvas = page.getByTestId('body-3d');
  const flat = hero(page).getByTestId('development-list');
  await expect(canvas.or(flat).first()).toBeVisible({ timeout: 20_000 });
  // Each step gives up after a few seconds (not the whole test's 90): if a slow renderer swaps in the list mid-test the
  // controls are gone, which the catch below accepts, instead of one step waiting out the test.
  const T = { timeout: 8_000 };
  if (await canvas.count()) {
    try {
    const angle = async () => Number(await canvas.getAttribute('data-angle', T));
    await hero(page).getByRole('button', { name: h.reset, exact: true }).click(T);
    await hero(page).getByRole('checkbox', { name: h.back, exact: true }).click(T);
    await expect.poll(async () => Math.abs(((await angle()) % (Math.PI * 2)) - Math.PI) < 0.1 || Math.abs(((await angle()) % (Math.PI * 2)) + Math.PI) < 0.1, { timeout: 5_000 }).toBe(true);
    await hero(page).getByRole('checkbox', { name: h.front, exact: true }).click(T);
    await expect.poll(async () => Math.abs((await angle()) % (Math.PI * 2)) < 0.1, { timeout: 5_000 }).toBe(true);
    // Dragging turns it.
    const box = (await canvas.boundingBox(T))!;
    const before = await angle();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    expect(Math.abs((await angle()) - before)).toBeGreaterThan(0.3);
    } catch (e) {
      // A slow software renderer swaps in the list mid-test: only that case is fine.
      if ((await canvas.count()) !== 0) throw e;
    }
  }
  expect(errors.filter((e) => !/favicon|Failed to load resource/i.test(e))).toEqual([]);
});

test('a double-click on the body resets the view and opens no sheet; a single click still opens one', async ({ page }) => {
  await progress(page, { motion: true });
  const canvas = page.getByTestId('body-3d');
  const flat = hero(page).getByTestId('development-list');
  await expect(canvas.or(flat).first()).toBeVisible({ timeout: 20_000 });
  test.skip((await canvas.count()) === 0, 'this browser cannot draw the 3D body');
  const angle = async () => Number(await canvas.getAttribute('data-angle'));
  const box = (await canvas.boundingBox())!;
  const bodyX = box.x + box.width / 2;
  const bodyY = box.y + box.height * 0.4;
  // Turn the body away from 0 with a drag that starts on empty background.
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10 + 70, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await angle()) % (Math.PI * 2)), { timeout: 5_000 }).toBeGreaterThan(0.3);
  // Double-click the body itself.
  await page.mouse.dblclick(bodyX, bodyY);
  await expect.poll(async () => Math.abs((await angle()) % (Math.PI * 2)) < 0.1 || Math.abs((await angle()) % (Math.PI * 2)) > Math.PI * 2 - 0.1, { timeout: 5_000 }).toBe(true);
  await page.waitForTimeout(600); // longer than the tap delay
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // A single click on the body still opens a sheet.
  await page.mouse.click(bodyX, bodyY);
  await expect(page.getByRole('dialog')).toBeVisible();
  // No floating label: the sheet is the only detail.
  await expect(page.getByTestId('body-3d-label')).toHaveCount(0);
});

test('the figure has an entrance, then a flick keeps turning it and slows down (inertia)', async ({ page }) => {
  await progress(page, { motion: true });
  const canvas = page.getByTestId('body-3d');
  if (!(await canvas.count())) test.skip(true, 'this browser cannot draw WebGL: the flat map is shown');
  // The entrance finishes by itself (the muscles fill in one after another, then the view is ready).
  const ready = await expect(canvas).toHaveAttribute('data-ready', 'true', { timeout: 15_000 }).then(() => true, () => false);
  test.skip(!ready || (await canvas.count()) === 0, 'a slow software renderer falls back to the flat map');
  const angle = async () => Number(await canvas.getAttribute('data-angle', { timeout: 2_000 }));
  const box = (await canvas.boundingBox({ timeout: 2_000 }))!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2 - 60, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, y, { steps: 3 }); // a quick flick
  await page.mouse.up();
  const atRelease = await angle();
  await page.waitForTimeout(350);
  const later = await angle();
  expect(Math.abs(later - atRelease), 'it keeps turning after the finger is up').toBeGreaterThan(0.04);
  // ...and settles: the turning slows to a stop.
  await page.waitForTimeout(2500);
  if ((await canvas.count()) === 0) return; // a slow software renderer swapped in the flat map
  const a = await angle();
  await page.waitForTimeout(400);
  expect(Math.abs((await angle()) - a)).toBeLessThan(0.05);
});

test('the 3D body follows the profile: height scales it, the same weight on a shorter body is wider, and sex shifts the shoulders and hips', async ({ page, context }) => {
  await progress(page, { motion: true, profile: { sex: 'male', height_cm: 192 } });
  const first = page.getByTestId('body-3d');
  await expect(first.or(hero(page).getByTestId('development-list')).first()).toBeVisible({ timeout: 20_000 });
  test.skip((await first.count()) === 0, 'this browser cannot draw the 3D body');
  // The three numbers are read in one step, because the weight loads after the profile and changes them.
  const read = async (p: Page, ready: (r: { height: number; upper: number; lower: number }) => boolean) => {
    const snap = () => p.getByTestId('body-3d').evaluate((el) => ({ height: Number(el.getAttribute('data-height')), upper: Number(el.getAttribute('data-upper')), lower: Number(el.getAttribute('data-lower')) }));
    await expect.poll(async () => ready(await snap()), { timeout: 10_000 }).toBe(true);
    await p.waitForTimeout(800); // the weight arrives a moment later
    return snap();
  };
  const tall = await read(page, (r) => r.height > 1.05);
  const other = await context.newPage();
  await other.emulateMedia({ reducedMotion: 'no-preference' });
  await progress(other, { motion: true, profile: { sex: 'female', height_cm: 158 } });
  const short = await read(other, (r) => r.height < 0.95);
  expect(tall.height).toBeGreaterThan(short.height);
  // The same logged weight on a shorter body is a higher BMI: the figure is wider.
  expect(short.upper).toBeGreaterThan(tall.upper);
  // Sex: the man is relatively broader at the shoulders, the woman at the hips.
  expect(tall.lower / tall.upper).toBeLessThan(1);
  expect(short.lower / short.upper).toBeGreaterThan(tall.lower / tall.upper);
});

test('Compare: Now / 4 weeks ago is not offered when there was no training four weeks ago', async ({ page }) => {
  await progress(page, { motion: true });
  const canvas = page.getByTestId('body-3d');
  await expect(canvas.or(hero(page).getByTestId('development-list')).first()).toBeVisible({ timeout: 20_000 });
  test.skip((await canvas.count()) === 0, 'this browser cannot draw the 3D body');
  // History is only from today: nothing to compare with yet.
  await expect(hero(page).getByRole('checkbox', { name: h.compareBefore, exact: true })).toHaveCount(0);
});

test('Compare toggle switches the colours between now and four weeks ago; Share downloads a PNG', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  backend.state.history = new Date(Date.now() - 40 * 86_400_000);
  await page.goto('/progress');
  await expect(hero(page)).toBeVisible();
  const canvas = page.getByTestId('body-3d');
  await expect(canvas.or(hero(page).getByTestId('development-list')).first()).toBeVisible({ timeout: 20_000 });
  test.skip((await canvas.count()) === 0, 'this browser cannot draw the 3D body');
  const before = hero(page).getByRole('checkbox', { name: h.compareBefore, exact: true });
  await expect(before).toBeVisible();
  await before.click();
  await expect(before).toBeChecked();
  await hero(page).getByRole('checkbox', { name: h.compareNow, exact: true }).click();
  const download = page.waitForEvent('download', { timeout: 15_000 });
  await hero(page).getByRole('button', { name: h.share, exact: true }).click();
  expect((await download).suggestedFilename()).toBe('fuelift-progress.png');
});

test('the week heat segment changes the legend and lists this week\'s muscles first', async ({ page }) => {
  await progress(page, { flat: true, motion: true });
  await expect(hero(page).getByTestId('development-legend')).toBeVisible();
  await hero(page).getByRole('radio', { name: h.heat.both, exact: true }).click();
  await expect(hero(page).getByTestId('week-legend')).toContainText(h.workedLot);
  await expect(hero(page).getByTestId('week-legend')).toContainText(h.workedSome);
  await expect(hero(page).getByTestId('development-legend')).toHaveCount(0);
  await hero(page).getByRole('radio', { name: h.heat.off, exact: true }).click();
  await expect(hero(page).getByTestId('development-legend')).toBeVisible();
});

/** The 3D body once it has mounted (the list shows for a moment before it), or null where this browser cannot draw it. */
async function body3d(page: Page) {
  const canvas = page.getByTestId('body-3d');
  const there = await canvas.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  return there ? canvas : null;
}

test('Goal draws the outline; the turn and spin buttons turn the body', async ({ page }) => {
  await progress(page, { motion: true });
  const canvas = (await body3d(page))!;
  test.skip(!canvas, 'this browser cannot draw the 3D body');
  await expect(canvas).toHaveAttribute('data-goal', 'false');
  await hero(page).getByRole('radio', { name: h.goal, exact: true }).click();
  await expect(canvas).toHaveAttribute('data-goal', 'true');
  const angle = async () => Number(await canvas.getAttribute('data-angle', { timeout: 5_000 }));
  await hero(page).getByRole('button', { name: h.turnRight, exact: true }).click();
  const after = await angle();
  await expect.poll(angle, { timeout: 8_000 }).toBeGreaterThan(after);
  await hero(page).getByRole('button', { name: h.spin, exact: true }).click();
  await expect(hero(page).getByRole('button', { name: h.stopSpin, exact: true })).toBeVisible();
  await expect(hero(page).getByRole('button', { name: h.spin, exact: true })).toBeVisible({ timeout: 30_000 });
});

test('touching the body during a spin stops it, and the button says so', async ({ page }) => {
  await progress(page, { motion: true });
  const canvas = (await body3d(page))!;
  test.skip(!canvas, 'this browser cannot draw the 3D body');
  const spin = hero(page).getByRole('button', { name: h.spin, exact: true });
  await spin.click();
  await expect(hero(page).getByRole('button', { name: h.stopSpin, exact: true })).toBeVisible();
  const box = (await canvas.boundingBox())!;
  // A press on the empty background beside the figure.
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  // A full spin takes over two seconds: the label must be back well before that.
  await expect(spin).toBeVisible({ timeout: 1_000 });
});
