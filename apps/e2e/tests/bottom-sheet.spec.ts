import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { signedInWithPlan } from '../support/app';

// #273: the phone bottom sheet has a handle, two heights, and closes when it is dragged down. Wide screens keep the centred dialog.
const c = en.common;

async function openMuscleSheet(page: Page) {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.history = new Date();
  await page.goto('/progress');
  // Progress opens the sheet from its "muscles worked" list (the body view moved to its own screen in the redesign).
  const row = page.getByTestId('muscles-worked-list').filter({ visible: true }).first().getByRole('button', { name: /^Quadriceps/ }).first();
  await row.scrollIntoViewIfNeeded();
  await row.click();
  const dialog = page.getByRole('dialog', { name: 'Quadriceps' });
  await expect(dialog).toBeVisible();
  return dialog;
}
const heightOf = async (page: Page) => (await page.getByRole('dialog', { name: 'Quadriceps' }).boundingBox())!.height;

test('phone: opens at about half height, the handle expands it, dragging down steps down and then closes', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the bottom sheet is the phone layout');
  const dialog = await openMuscleSheet(page);
  const view = page.viewportSize()!;
  await expect.poll(() => heightOf(page)).toBeLessThan(view.height * 0.62);
  const handle = dialog.getByTestId('sheet-handle');
  await expect(handle).toHaveAccessibleName(c.sheetMore);
  await handle.click();
  await expect(handle).toHaveAccessibleName(c.sheetLess);
  await expect.poll(() => heightOf(page)).toBeGreaterThan(view.height * 0.8);
  // Drag the handle down: full -> half -> closed.
  for (const stillOpen of [true, false]) {
    const box = (await dialog.getByTestId('sheet-handle').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 40, { steps: 4 });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 140, { steps: 4 });
    await page.mouse.up();
    if (stillOpen) await expect.poll(() => heightOf(page)).toBeLessThan(view.height * 0.62);
  }
  await expect(page.getByRole('dialog', { name: 'Quadriceps' })).toHaveCount(0);
});

test('phone: the content of a sheet is unchanged and Esc closes it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the bottom sheet is the phone layout');
  const dialog = await openMuscleSheet(page);
  await expect(dialog.getByTestId('muscle-about')).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Quadriceps' })).toHaveCount(0);
});

test('desktop and tablet keep the centred dialog, without the handle', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'the centred dialog is the wide layout');
  const dialog = await openMuscleSheet(page);
  await expect(dialog.getByTestId('sheet-handle')).toHaveCount(0);
});
