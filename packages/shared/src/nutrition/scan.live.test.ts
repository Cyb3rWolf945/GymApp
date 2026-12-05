import { describe, expect, it } from 'vitest';
import { callStructured } from '../ai/openrouter';
import { getModelProfile } from '../ai/models.config';
import { SCAN_SYSTEM_PROMPT, SCAN_USER_PROMPT, ScanModelSchema, checkImage } from './scan';

// Live: asks the real dev (free) vision model about a synthetic picture (a red disc with a stem: no real photo, no user data).
// Skipped unless RUN_LIVE_AI=1, so CI never calls a model.
const SYNTHETIC_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAIAAAAErfB6AAACYUlEQVR4nO3RsW0cQAxFQRXhWLGLcP9wG47VhDLhAkeC9rh8N8ArgPzz9vHxT+Hexi/Q0QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHezngP79/PTZ+z+kAz590NMDzJx0N8PxJRwM8f9LRAM+fdDTA8ycdDfD8SUcDPH/S0QDPn3S0JvDf9/fvNX75j9cB/jZqG3s98I+7xqQXAz+BNsC8EvjJtKuZlwEP0i5lXgM8jrqUeQfwuOVe4wXA44qrja8GHscLMN8LPG7WML4UeFwrY3wj8LhTyfg64HGhmPFdwOM2PeOLgMdVksa3AI97VI0BA6a72XgeeNygbTwMPL5+3hgwYLqbjQEDprvZGDBgupuNAQOmu9kYMGDAgOleawwYMGDAgAHTnTEGDBgwYMCAAQN+pQDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHawIzfrIuYMCAAQMGzHhGFzBgwIAZX6sLGDDjzbqAATPerAsYMOPNuoABM96sewVw23h82yuAq8bjqwIGzHiz7l3AJePxJS8FbhiPb3g18Hbj8fUWAO81Ht9tDfBG4/HFlgHvMh7faiXwCubxfdYD32w8vkwE+E7j8U1SwFcxj++QBR5nHv/9JYBHmMf/fTngpzGP//jSwF9x/W8d4MdeHPWxJrC+AhwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxwPcDzA8QDHAxzvE73e9LiUycWEAAAAAElFTkSuQmCC';

describe.skipIf(!process.env.RUN_LIVE_AI)('scan-food live (dev vision model, synthetic picture)', () => {
  it('answers in the schema: a list of foods with grams and a confidence', async () => {
    const img = checkImage(SYNTHETIC_PNG);
    expect(img.ok).toBe(true);
    if (!img.ok) return;
    const logs: unknown[] = [];
    const out = await callStructured(
      { profile: getModelProfile('dev'), apiKey: process.env.OPENROUTER_API_KEY ?? '', log: (l) => void logs.push(l) },
      { role: 'vision', schemaName: 'scan_food', schema: ScanModelSchema, system: SCAN_SYSTEM_PROMPT, user: SCAN_USER_PROMPT, images: [img.dataUrl], userId: null, timeoutMs: 90_000 },
    );
    expect(Array.isArray(out.items)).toBe(true);
    expect(logs).toHaveLength(1);
  }, 120_000);
});
