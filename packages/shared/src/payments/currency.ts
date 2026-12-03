// Price and currency helpers. Pure; no Stripe or checkout code here.

const EURO_AREA = new Set(['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK']);

/** EUR for euro-area country codes (case-insensitive), USD otherwise. */
export function currencyForRegion(region: string | undefined): 'EUR' | 'USD' {
  return region && EURO_AREA.has(region.toUpperCase()) ? 'EUR' : 'USD';
}

/** A whole cents amount as a localised price string, e.g. 1999 -> "$19.99" / "€19.99". */
export function formatPrice(amountCents: number, currency: 'EUR' | 'USD', locale = 'en'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amountCents / 100);
}
