// Price and currency helpers. Pure; no Stripe or checkout code here.

const EURO_AREA = new Set(['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'BG', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK']);

/** EUR for euro-area country codes (case-insensitive), USD otherwise. */
export function currencyForRegion(region: string | undefined): 'EUR' | 'USD' {
  return region && EURO_AREA.has(region.toUpperCase()) ? 'EUR' : 'USD';
}

/** A whole cents amount as a localised price string, e.g. 1999 -> "$19.99" / "€19.99". */
export function formatPrice(amountCents: number, currency: 'EUR' | 'USD', locale = 'en'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amountCents / 100);
}

// ---------- E-69: EUR and USD. The database and Stripe use lowercase codes; Intl wants uppercase.

export type Currency = 'usd' | 'eur';
export const CURRENCIES: readonly Currency[] = ['usd', 'eur'];

/** A currency from untrusted input (a request body, a saved setting). Null when it is not one we sell in. */
export function parseCurrency(raw: unknown): Currency | null {
  return typeof raw === 'string' && (CURRENCIES as readonly string[]).includes(raw.trim().toLowerCase()) ? (raw.trim().toLowerCase() as Currency) : null;
}

// Time zones of euro-area countries, for people whose device language has no region ("en").
const EURO_ZONES = new Set([
  'Europe/Vienna', 'Europe/Brussels', 'Europe/Sofia', 'Asia/Nicosia', 'Asia/Famagusta', 'Europe/Nicosia', 'Europe/Tallinn', 'Europe/Helsinki', 'Europe/Paris',
  'Europe/Berlin', 'Europe/Busingen', 'Europe/Athens', 'Europe/Zagreb', 'Europe/Dublin', 'Europe/Rome', 'Europe/Riga', 'Europe/Vilnius', 'Europe/Luxembourg',
  'Europe/Malta', 'Europe/Amsterdam', 'Europe/Lisbon', 'Atlantic/Azores', 'Atlantic/Madeira', 'Europe/Ljubljana', 'Europe/Bratislava', 'Europe/Madrid',
  'Africa/Ceuta', 'Atlantic/Canary',
]);

/** The region of a locale tag: "pt-PT" -> "PT", "en-US" -> "US", "en" -> undefined. */
export function regionOfLocale(locale: string | undefined): string | undefined {
  const m = /^[a-z]{2,3}(?:[-_][A-Za-z]{4})?[-_]([A-Za-z]{2}|\d{3})\b/i.exec(locale ?? '');
  return m && /^[A-Za-z]{2}$/.test(m[1]!) ? m[1]!.toUpperCase() : undefined;
}

/**
 * The currency to start with: the country if known, else the region of the device language, else the time zone.
 * Euro-area countries get EUR, everywhere else USD. The user can always switch (unless their account is locked).
 */
export function currencyFor(locale?: string, timeZone?: string, country?: string): Currency {
  const region = country || regionOfLocale(locale);
  if (region) return currencyForRegion(region) === 'EUR' ? 'eur' : 'usd';
  return timeZone && EURO_ZONES.has(timeZone) ? 'eur' : 'usd';
}

/** "€9.99" / "$9.99" from whole cents. */
export const formatMoney = (cents: number, currency: Currency, locale = 'en'): string => formatPrice(cents, currency === 'eur' ? 'EUR' : 'USD', locale);

/** Price per day for the paywall: monthly over 30.4 days, annual over 365. */
export const perDayMoney = (cents: number, interval: 'month' | 'year', currency: Currency, locale = 'en'): string =>
  formatMoney(cents / (interval === 'month' ? 30.4 : 365), currency, locale);

export type CheckoutCurrency = { ok: true; currency: Currency } | { ok: false; status: 400 | 409; error: string; locked?: Currency };

/**
 * The currency a checkout runs in. The client asks; the server decides. A Stripe customer can only be billed in one currency,
 * so once they have one (`customerCurrency`) every checkout uses it and a request for the other one is refused.
 * An unknown currency is refused. No request means the customer's currency, else USD.
 */
export function checkoutCurrency(requested: unknown, customerCurrency: unknown): CheckoutCurrency {
  const locked = parseCurrency(customerCurrency);
  if (requested === undefined || requested === null || requested === '') return { ok: true, currency: locked ?? 'usd' };
  const want = parseCurrency(requested);
  if (!want) return { ok: false, status: 400, error: 'Pick EUR or USD.' };
  if (locked && locked !== want) return { ok: false, status: 409, error: `Your account bills in ${locked.toUpperCase()}.`, locked };
  return { ok: true, currency: want };
}

/** The price row for a plan in a currency (the row set comes from `resolvePrices`). */
export function priceRowFor<T extends { lookup_key: string; currency?: Currency }>(rows: readonly T[], lookupKey: string, currency: Currency): T | undefined {
  return rows.find((r) => r.lookup_key === lookupKey && (r.currency ?? 'usd') === currency);
}

/**
 * Which currency the picker starts in: the account's billing currency when there is one (it cannot change), else what the person
 * chose on this device, else what they saved on their profile, else the default from their region.
 */
export function pickCurrency(o: { locked?: unknown; stored?: unknown; saved?: unknown; fallback: Currency }): { currency: Currency; locked: boolean } {
  const locked = parseCurrency(o.locked);
  if (locked) return { currency: locked, locked: true };
  return { currency: parseCurrency(o.stored) ?? parseCurrency(o.saved) ?? o.fallback, locked: false };
}
