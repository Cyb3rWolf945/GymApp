import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, openSettingsRow, shown, signedInWithPlan } from '../support/app';

const c = en.coach;

test('Today greets in the saved coach style; Settings changes it and saves it to the profile', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.profile = { ...(backend.state.profile as object), coach_style: 'hype' };
  await page.goto('/');
  await expect(shown(page, en.home.title)).toBeVisible();
  await expect(page.getByText(new RegExp(`^(${c.greeting.hype.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`)).filter({ visible: true }).first()).toBeVisible();

  await page.goto('/settings');
  await openSettingsRow(page, c.rowLabel(c.mascots.blaze.name));
  await expect(shown(page, c.pickerTitle)).toBeVisible();
  await expect(page.getByTestId('mascot-blaze-happy').filter({ visible: true }).first()).toBeVisible();
  const iron = page.getByRole('radio', { name: `${c.mascots.iron.name}, ${c.styles.direct.label}` });
  await iron.click();
  await expect.poll(() => backend.writesTo('/profiles').length).toBeGreaterThan(0);
  expect(backend.writesTo('/profiles').at(-1)!.body).toEqual({ coach_style: 'direct' });
  await expect(iron).toBeChecked();
  await expect(shown(page, c.mascots.iron.line)).toBeVisible();
  await expect(shown(page, c.styles.direct.example)).toBeVisible();
  await button(page, c.pick(c.mascots.iron.name)).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${c.rowLabel(c.mascots.iron.name)}`) }).filter({ visible: true }).first()).toBeVisible();
});

test('without a saved style the coach is Kett, friendly', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/');
  await expect(shown(page, en.home.title)).toBeVisible();
  await expect(page.getByText(new RegExp(`^(${c.greeting.friendly.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`)).filter({ visible: true }).first()).toBeVisible();
  await page.goto('/settings');
  await openSettingsRow(page, c.rowLabel(c.mascots.kett.name));
  await expect(page.getByRole('radio', { name: `${c.mascots.kett.name}, ${c.styles.friendly.label}` })).toBeChecked();
});
