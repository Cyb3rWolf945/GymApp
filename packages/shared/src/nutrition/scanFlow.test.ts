import { describe, expect, it } from 'vitest';
import { type ScanDeps, scanFood } from './scanFlow';

const JPEG = Buffer.from(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46])).toString('base64');
const catalog = [{ id: 'rice', name: 'Cooked rice', per100: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 } }];

function deps(over: Partial<ScanDeps> & { calls?: string[] } = {}): ScanDeps & { calls: string[] } {
  const calls = over.calls ?? [];
  return {
    calls,
    tierOf: async () => 'pro',
    usage: async () => ({ month: 3, minute: 0 }),
    catalog: async () => catalog,
    seeFood: async (url) => {
      calls.push(url);
      return { items: [{ name: 'cooked rice', grams: 150, confidence: 'high' }] };
    },
    now: () => new Date('2026-12-05T20:00:00Z'),
    ...over,
  } as ScanDeps & { calls: string[] };
}

describe('scanFood', () => {
  it('sends the photo to the model once and returns catalogue calories with the scans left', async () => {
    const d = deps();
    const r = await scanFood(d, 'u1', JPEG);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(r.items[0].match?.macros.kcal).toBe(195);
    expect(r.left).toBe(56);
    expect(d.calls).toHaveLength(1);
    expect(d.calls[0].startsWith('data:image/jpeg;base64,')).toBe(true);
  });
  it('refuses a bad photo before anything else is asked', async () => {
    let asked = false;
    const d = deps({ tierOf: async () => { asked = true; return 'pro'; } });
    expect(await scanFood(d, 'u1', 'AAAA')).toEqual({ kind: 'bad_image', reason: 'not_an_image' });
    expect(await scanFood(d, 'u1', undefined)).toEqual({ kind: 'bad_image', reason: 'missing' });
    expect(asked).toBe(false);
    expect(d.calls).toEqual([]);
  });
  it('refuses without a plan that includes scans, and never calls the model', async () => {
    const d = deps({ tierOf: async () => 'basic' });
    expect(await scanFood(d, 'u1', JPEG)).toEqual({ kind: 'refused', reason: 'no_plan' });
    expect(d.calls).toEqual([]);
  });
  it('refuses at the monthly quota and at the per-minute rate', async () => {
    expect(await scanFood(deps({ usage: async () => ({ month: 60, minute: 0 }) }), 'u1', JPEG)).toEqual({ kind: 'refused', reason: 'monthly' });
    expect(await scanFood(deps({ usage: async () => ({ month: 1, minute: 5 }) }), 'u1', JPEG)).toEqual({ kind: 'refused', reason: 'rate' });
  });
  it('asks for the usage of this month and of the last minute', async () => {
    let seen: string[] = [];
    await scanFood(deps({ usage: async (_u, a, b) => { seen = [a, b]; return { month: 0, minute: 0 }; } }), 'u1', JPEG);
    expect(seen).toEqual(['2026-12-01T00:00:00.000Z', '2026-12-05T19:59:00.000Z']);
  });
  it('says the model failed when it throws, without a result', async () => {
    const d = deps({ seeFood: async () => { throw new Error('timeout'); } });
    expect(await scanFood(d, 'u1', JPEG)).toEqual({ kind: 'model_failed' });
  });
  it('returns an empty list when the photo shows no food', async () => {
    const d = deps({ seeFood: async () => ({ items: [] }) });
    expect(await scanFood(d, 'u1', JPEG)).toEqual({ kind: 'ok', items: [], left: 56 });
  });
});
