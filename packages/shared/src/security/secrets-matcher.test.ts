import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM script imported at test runtime by esbuild; no type declarations.
import { findSecrets, isForbiddenEnvPath } from '../../../../scripts/secrets-matcher.mjs';

describe('secrets matcher', () => {
  it('flags a real Stripe live secret without ever returning its value', () => {
    const r = findSecrets(`KEY=${'sk_' + 'live_'}FAKE_EXAMPLE_KEY_NOT_REAL`, 'app.js');
    expect(r).toHaveLength(1);
    expect(r[0].pattern).toBe('stripe live secret');
    expect(JSON.stringify(r)).not.toContain('sk_' + 'live_');
  });
  it('flags the other secret families', () => {
    expect(findSecrets(`x ${'rk_' + 'live_'}abc123`, 'f')).toContainEqual(expect.objectContaining({ pattern: 'stripe restricted live secret' }));
    expect(findSecrets(`x ${'sk-or-' + 'v1-'}abc`, 'f')).toContainEqual(expect.objectContaining({ pattern: 'OpenRouter key' }));
    expect(findSecrets(`x ${'sb_' + 'secret_'}abc`, 'f')).toContainEqual(expect.objectContaining({ pattern: 'Supabase secret' }));
    expect(findSecrets(`x ${'sbp' + '_'}${'0'.repeat(40)}`, 'f')).toContainEqual(expect.objectContaining({ pattern: 'Supabase service key (sbp_)' }));
  });
  it('flags a service_role JWT', () => {
    const jwt = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')}.sig`;
    expect(findSecrets(`Authorization: ${jwt}`, 'f')).toContainEqual(expect.objectContaining({ pattern: 'service_role JWT' }));
  });
  it('allows the publishable key and .env.example', () => {
    expect(findSecrets('KEY=sb_publishable_abc123', 'f')).toEqual([]);
    expect(isForbiddenEnvPath('.env.example')).toBe(false);
    expect(isForbiddenEnvPath('.env')).toBe(true);
    expect(isForbiddenEnvPath('.env.local')).toBe(true);
    expect(isForbiddenEnvPath('src/.env.production')).toBe(true);
  });
  it('reports the tracked .env as a finding on line 1', () => {
    expect(findSecrets('SECRET=1', '.env')).toEqual([{ line: 1, pattern: 'tracked .env file' }]);
  });
});
