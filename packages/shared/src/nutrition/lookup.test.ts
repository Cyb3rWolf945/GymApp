import { describe, expect, it } from 'vitest';
import { type LookupDeps, lookupBarcode, offProductUrl } from './lookup';

const CODE = '4006381333931'; // a valid EAN-13
const body = { status: 1, product: { product_name: 'Muesli', brands: 'Acme, Other', nutriments: { 'energy-kcal_100g': 360, proteins_100g: 9, carbohydrates_100g: 62, fat_100g: 7 } } };

function deps(over: Partial<LookupDeps> & { calls?: string[] } = {}): LookupDeps & { calls: string[] } {
  const calls: string[] = over.calls ?? [];
  let t = 1_000;
  return {
    calls,
    fetch: async (url) => {
      calls.push(url);
      return { ok: true, status: 200, json: async () => body };
    },
    now: () => t++,
    cache: new Map(),
    ...over,
  } as LookupDeps & { calls: string[] };
}

describe('lookupBarcode', () => {
  it('returns the parsed product for a known barcode', async () => {
    const d = deps();
    const r = await lookupBarcode(` ${CODE} `, d);
    expect(r).toEqual({ status: 'ok', product: { name: 'Muesli', brand: 'Acme', kcal100: 360, proteinG100: 9, carbsG100: 62, fatG100: 7 } });
    expect(d.calls).toEqual([offProductUrl(CODE)]);
  });
  it('rejects a code that is not a valid barcode without asking OFF', async () => {
    const d = deps();
    expect((await lookupBarcode('4006381333932', d)).status).toBe('invalid');
    expect((await lookupBarcode('abc', d)).status).toBe('invalid');
    expect(d.calls).toEqual([]);
  });
  it('says not found for a 404, for status 0 and for a product without energy', async () => {
    expect((await lookupBarcode(CODE, deps({ fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) }))).status).toBe('not_found');
    expect((await lookupBarcode(CODE, deps({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ status: 0 }) }) }))).status).toBe('not_found');
    expect((await lookupBarcode(CODE, deps({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ status: 1, product: { product_name: 'x', nutriments: {} } }) }) }))).status).toBe('not_found');
  });
  it('says unavailable for a server error or a thrown error, and does not cache that', async () => {
    const d = deps({ fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }) });
    expect((await lookupBarcode(CODE, d)).status).toBe('unavailable');
    expect(d.cache.size).toBe(0);
    const t = deps({ fetch: async () => { throw new Error('timeout'); } });
    expect((await lookupBarcode(CODE, t)).status).toBe('unavailable');
    expect(t.cache.size).toBe(0);
  });
  it('answers from the cache until it expires, found or not', async () => {
    const d = deps({ ttlMs: 100 });
    await lookupBarcode(CODE, d);
    await lookupBarcode(CODE, d);
    expect(d.calls).toHaveLength(1);
    let now = 5_000;
    d.now = () => now;
    await lookupBarcode(CODE, d); // the entry is older than 100 ms by now
    expect(d.calls).toHaveLength(2);
    now += 10;
    await lookupBarcode(CODE, d);
    expect(d.calls).toHaveLength(2);
  });
});
