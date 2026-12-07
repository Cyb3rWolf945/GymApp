import { type Currency, currencyFor, parseCurrency } from '@gymapp/shared';

/** Where the choice is kept on this device (web: localStorage). The profile copy follows the account. */
export const CURRENCY_STORAGE_KEY = 'fuelift.currency';

/** What the device language and time zone suggest: euro-area countries get EUR, everywhere else USD. */
export function deviceCurrency(): Currency {
  try {
    const locale = typeof navigator !== 'undefined' ? navigator.language : undefined;
    return currencyFor(locale, Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return 'usd';
  }
}

export function readStoredCurrency(): Currency | null {
  try {
    return parseCurrency(globalThis.localStorage?.getItem(CURRENCY_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function storeCurrency(currency: Currency): void {
  try {
    globalThis.localStorage?.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
}
