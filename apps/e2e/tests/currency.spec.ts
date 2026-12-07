import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan, shown } from '../support/app';

const p = en.paywall;
const checkouts = (b: Awaited<ReturnType<typeof signedInWithPlan>>) => b.writesTo('/stripe-checkout').map((w) => w.body as { priceKey: string; currency: string });
const currencyOption = (page: Page, label: string) => page.getByRole('radio', { name: label });

test.describe('a visitor in Europe', () => {
  test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });

  test('sees EUR first, switches to USD, and Checkout starts in USD with the same plan', async ({ page, context }) => {
    const backend = await signedInWithPlan(page);
    await page.goto('/paywall');
    await expect(shown(page, p.title)).toBeVisible();

    await expect(currencyOption(page, p.currencies.eur)).toBeChecked();
    await expect(shown(page, p.perYear('€119.99'))).toBeVisible();
    await expect(page.getByText(/€0\.33\/day/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText(/\$\d/).filter({ visible: true })).toHaveCount(0); // no dollar sign anywhere

    await currencyOption(page, p.currencies.usd).click();
    await expect(currencyOption(page, p.currencies.usd)).toBeChecked();
    await expect(shown(page, p.perYear('$119.99'))).toBeVisible();
    await expect(page.getByText(/€\d/).filter({ visible: true })).toHaveCount(0);
    await expect(shown(page, p.eliteHighlight('$5'))).toBeVisible();

    // The choice is kept on the device.
    await page.reload();
    await expect(currencyOption(page, p.currencies.usd)).toBeChecked();

    const popup = context.waitForEvent('page');
    await button(page, p.ctaTrial(7)).click();
    await (await popup).close();
    expect(checkouts(backend)).toEqual([expect.objectContaining({ priceKey: 'pro_annual', currency: 'usd' })]);
  });

  test('the choice is saved on the profile', async ({ page }) => {
    const backend = await signedInWithPlan(page);
    await page.goto('/paywall');
    await currencyOption(page, p.currencies.usd).click();
    await expect.poll(() => backend.state.profile?.currency).toBe('usd');
  });
});

test.describe('a customer who already pays in EUR', () => {
  test('cannot switch: the picker stays in EUR with a short note, and Checkout uses EUR', async ({ page, context }) => {
    const backend = await signedInWithPlan(page); // an English-language device in the US: it would default to USD
    backend.state.billingCurrency = 'eur';
    await page.goto('/paywall');
    await expect(shown(page, p.title)).toBeVisible();

    await expect(shown(page, p.currencyLocked('EUR'))).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: p.currencyLabel })).toHaveCount(0);
    await expect(shown(page, p.perYear('€119.99'))).toBeVisible();

    const popup = context.waitForEvent('page');
    await button(page, p.ctaTrial(7)).click();
    await (await popup).close();
    expect(checkouts(backend)).toEqual([expect.objectContaining({ priceKey: 'pro_annual', currency: 'eur' })]);
  });
});
