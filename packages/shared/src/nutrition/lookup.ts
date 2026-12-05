import { isValidBarcode } from './barcode.ts';
import { type OffProduct, parseOffProduct } from './off.ts';

// Barcode lookup against Open Food Facts, with the network and the clock passed in so it is tested without either.

export type LookupResult =
  | { status: 'ok'; product: OffProduct }
  | { status: 'invalid' } // not a valid EAN-8, EAN-13 or UPC-A
  | { status: 'not_found' } // OFF has no such product, or no usable nutrition for it
  | { status: 'unavailable' }; // OFF did not answer (network, timeout, a server error)

export interface LookupDeps {
  fetch: (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
  now: () => number;
  /** Answers by barcode, kept for `ttlMs`: both found and not found, never an "unavailable". */
  cache: Map<string, { at: number; value: LookupResult }>;
  ttlMs?: number;
}

export const OFF_FIELDS = 'product_name,generic_name,brands,nutriments';
export const offProductUrl = (code: string): string => `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`;
const DEFAULT_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE = 500;

/** Look up one barcode. Never throws: every failure is a `status`. */
export async function lookupBarcode(rawCode: string, deps: LookupDeps): Promise<LookupResult> {
  const code = rawCode.trim();
  if (!isValidBarcode(code)) return { status: 'invalid' };
  const ttl = deps.ttlMs ?? DEFAULT_TTL_MS;
  const hit = deps.cache.get(code);
  if (hit && deps.now() - hit.at < ttl) return hit.value;
  let value: LookupResult;
  try {
    const res = await deps.fetch(offProductUrl(code));
    if (res.status === 404) value = { status: 'not_found' };
    else if (!res.ok) return { status: 'unavailable' };
    else {
      const product = parseOffProduct(await res.json());
      value = product ? { status: 'ok', product } : { status: 'not_found' };
    }
  } catch {
    return { status: 'unavailable' };
  }
  if (deps.cache.size >= MAX_CACHE) deps.cache.delete(deps.cache.keys().next().value as string);
  deps.cache.set(code, { at: deps.now(), value });
  return value;
}
