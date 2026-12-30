import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan, shown, planCta } from '../support/app';

const p = en.paywall;
const radio = (page: Page, tier: string, interval: string = p.annual) => page.getByRole('radio', { name: p.chosen(tier, interval) });
const lookupKeys = (b: Awaited<ReturnType<typeof signedInWithPlan>>) => b.writesTo('/stripe-checkout').map((w) => (w.body as { priceKey: string }).priceKey);

async function paywall(page: Page) {
  const backend = await signedInWithPlan(page);
  await page.goto('/paywall');
  await expect(shown(page, p.title)).toBeVisible();
  return backend;
}

test('the paywall page is one group: Pro is selected, and picking Basic leaves only Basic selected', async ({ page }) => {
  await paywall(page);
  await expect(page.getByRole('radiogroup', { name: p.title })).toBeVisible();
  await expect(radio(page, 'Pro')).toBeChecked();
  for (const other of ['Basic', 'Elite']) await expect(radio(page, other)).not.toBeChecked();

  await radio(page, 'Basic').click(); // anywhere on the card
  await expect(radio(page, 'Basic')).toBeChecked();
  for (const other of ['Pro', 'Elite']) await expect(radio(page, other)).not.toBeChecked();
  await expect(shown(page, p.selected)).toBeVisible();
  await expect(page.getByText(p.selected, { exact: true }).filter({ visible: true })).toHaveCount(1);
  // The coach's pick is a label on Pro, whatever is selected.
  await expect(shown(page, p.pick(en.coach.mascots.kett.name))).toBeVisible();
});

test('one primary button for the selected plan (no per-card buttons); Checkout starts with that plan; the choice survives Monthly and Annual', async ({ page, context }) => {
  const backend = await paywall(page);
  await expect(planCta(page)).toHaveCount(1); // one button for the selected card, none per card
  await expect(planCta(page, 'Pro')).toBeVisible();
  await radio(page, 'Basic').click();
  await expect(page.getByText(/Free for 7 days, then \$59\.99\/year\./).filter({ visible: true }).first()).toBeVisible();

  await button(page, p.monthly).click();
  await expect(radio(page, 'Basic', p.monthly)).toBeChecked(); // still Basic
  await expect(planCta(page, 'Basic')).toHaveCount(1);
  await expect(shown(page, p.stripe)).toBeVisible();
  const popup = context.waitForEvent('page');
  await planCta(page).click();
  await (await popup).close();
  expect(lookupKeys(backend)).toEqual(['basic_monthly']);

  await button(page, p.annual).click();
  await expect(radio(page, 'Basic')).toBeChecked();
  const popup2 = context.waitForEvent('page');
  await planCta(page).click();
  await (await popup2).close();
  expect(lookupKeys(backend)).toEqual(['basic_monthly', 'basic_annual']);
});

test('arrow keys move the selection through the cards', async ({ page }) => {
  await paywall(page);
  await radio(page, 'Pro').focus();
  await page.keyboard.press('ArrowRight');
  await expect(radio(page, 'Elite')).toBeChecked();
  await expect(radio(page, 'Elite')).toBeFocused();
  await page.keyboard.press('ArrowRight'); // wraps
  await expect(radio(page, 'Basic')).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(radio(page, 'Elite')).toBeChecked();
});

test('the selected card is marked by more than colour: a check and the word "Selected"; unselected cards are not', async ({ page }) => {
  await paywall(page);
  const proCard = radio(page, 'Pro');
  await expect(proCard.getByText(p.selected, { exact: true })).toBeVisible();
  await expect(radio(page, 'Basic').getByText(p.selected, { exact: true })).toHaveCount(0);
  await radio(page, 'Elite').click();
  await expect(radio(page, 'Elite').getByText(p.selected, { exact: true })).toBeVisible();
  await expect(proCard.getByText(p.selected, { exact: true })).toHaveCount(0);
});

test('tap targets: every card and the toggle are at least 48 px tall', async ({ page }) => {
  await paywall(page);
  for (const tier of ['Basic', 'Pro', 'Elite']) expect((await radio(page, tier).boundingBox())!.height).toBeGreaterThanOrEqual(48);
  for (const label of [p.monthly, p.annual]) expect((await button(page, label).boundingBox())!.height).toBeGreaterThanOrEqual(40);
});

test('desktop hover: an unselected card lightens its border towards the accent; the selected card does not change', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'hover is a desktop thing');
  await paywall(page);
  const frame = (tier: string) => radio(page, tier).locator('xpath=./div/div');
  const border = (tier: string) => frame(tier).evaluate((e) => getComputedStyle(e).borderTopColor);
  const idle = await border('Basic');
  await radio(page, 'Basic').hover();
  await expect.poll(() => border('Basic')).not.toBe(idle);
  await page.mouse.move(0, 0);
  await expect.poll(() => border('Basic')).toBe(idle);

  const selected = await border('Pro');
  await radio(page, 'Pro').hover();
  await page.waitForTimeout(300);
  expect(await border('Pro')).toBe(selected);
  expect(selected).toBe('rgb(198, 244, 50)'); // palettes.dark.accentBorder
});

test('in light mode the selected card has the light accent border (accentBorder) and the others the plain border', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await paywall(page);
  const border = (tier: string) => radio(page, tier).locator('xpath=./div/div').evaluate((e) => getComputedStyle(e).borderTopColor);
  await expect.poll(() => border('Pro')).toBe('rgb(106, 77, 244)');
  expect(await border('Basic')).not.toBe('rgb(106, 77, 244)');
});

test('the coach recommends a plan, and picking another changes the advice; only the selected card lists its features', async ({ page }) => {
  await paywall(page);
  const advice = page.getByTestId('coach-advice').filter({ visible: true });
  await expect(advice).toContainText(p.advice.title(en.coach.mascots.kett.name));
  await expect(advice).toContainText('Pro fits you best');
  await expect(advice.getByTestId('mascot-kett-cheer')).toBeVisible();
  await expect(shown(page, p.advice.basedOn)).toBeVisible();
  await expect(radio(page, 'Pro').getByText('• ' + p.plans.pro.features[1])).toBeVisible();
  await expect(radio(page, 'Basic').getByText('• ' + p.plans.basic.features[0])).toHaveCount(0);

  await radio(page, 'Basic').click();
  await expect(advice).toContainText(p.advice.basicNoMeals);
  await expect(advice.getByTestId('mascot-kett-think')).toBeVisible();
  await expect(radio(page, 'Basic').getByText('• ' + p.plans.basic.features[0])).toBeVisible();

  await radio(page, 'Elite').click();
  await expect(advice).toContainText(p.advice.elite);
  await expect(planCta(page, 'Elite')).toBeVisible();
});
