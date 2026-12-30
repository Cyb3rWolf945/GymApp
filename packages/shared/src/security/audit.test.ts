import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../db/harness';

// Static launch audit (E-28). Reads the repo, so it fails the moment a rule from CLAUDE.md is broken.
const ROOT = join(__dirname, '../../../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (['node_modules', '.next', '.expo', 'dist', '.web', 'coverage', 'test-results'].includes(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}
const code = (dir: string) => walk(join(ROOT, dir)).filter((f) => /\.(ts|tsx|js|jsx|mjs)$/.test(f) && !/\.test\.|\.spec\./.test(f));

describe('service-role key never reaches a client', () => {
  it('the mobile app never reads it', () => {
    const hits = [...code('apps/mobile/app'), ...code('apps/mobile/src')].filter((f) => /service[_-]?role|SERVICE_ROLE/i.test(readFileSync(f, 'utf8')));
    expect(hits.map((f) => relative(ROOT, f))).toEqual([]);
  });

  it('no public env name (EXPO_PUBLIC_*, NEXT_PUBLIC_*) carries a secret', () => {
    const files = [...code('apps'), ...code('packages'), ...code('supabase')];
    const bad = files.filter((f) => /(EXPO_PUBLIC|NEXT_PUBLIC)_[A-Z0-9_]*(SERVICE|SECRET|PRIVATE)/.test(readFileSync(f, 'utf8')));
    expect(bad.map((f) => relative(ROOT, f))).toEqual([]);
    for (const env of ['.env.example', 'apps/admin/.env.example']) {
      if (existsSync(join(ROOT, env))) expect(read(env)).not.toMatch(/(EXPO_PUBLIC|NEXT_PUBLIC)_[A-Z0-9_]*(SERVICE|SECRET|PRIVATE)/);
    }
  });

  it('in the admin app only server code touches it, and the client factory is server-only', () => {
    expect(read('apps/admin/src/lib/supabase/admin.ts')).toMatch(/^import 'server-only';/);
    const users = code('apps/admin/src').filter((f) => /SUPABASE_SERVICE_ROLE_KEY/.test(readFileSync(f, 'utf8')));
    for (const f of users) expect(readFileSync(f, 'utf8'), relative(ROOT, f)).not.toMatch(/^['"]use client['"]/m);
  });

  it('no admin client component imports the service-role factory', () => {
    const offenders = code('apps/admin/src').filter((f) => {
      const src = readFileSync(f, 'utf8');
      return /^['"]use client['"]/m.test(src) && /supabase\/admin['"]/.test(src);
    });
    expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
  });
});

describe('.env files are not committed', () => {
  it('git tracks no .env except the examples', () => {
    let tracked: string[];
    try {
      tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
    } catch {
      return; // not a git checkout (a source tarball): nothing to check
    }
    const envs = tracked.filter((p) => /(^|\/)\.env(\.|$)/.test(p) && !p.endsWith('.env.example'));
    expect(envs).toEqual([]);
  });

  it('.gitignore keeps them out', () => {
    expect(read('.gitignore')).toMatch(/^\.env$/m);
    expect(read('.gitignore')).toMatch(/^\.env\.local$/m);
  });
});

describe('the migrated schema: grants and policies (CLAUDE.md)', () => {
  // Server-only tables: RLS on, no policy, no grant for anon/authenticated (see schema.test.ts).
  const serverOnly = [
    'ai_call_logs', 'guardrail_events', 'analytics_events', 'admins', 'admin_audit_log', 'prompt_versions', 'eval_runs',
    'ad_creatives', 'ad_insights_daily', 'cost_entries', 'revenue_daily', 'stripe_events', 'mrr_daily', 'stripe_webhook_failures', 'community_checks',
  ];
  let db: PGlite;
  beforeAll(async () => {
    db = await createDb();
  }, 60_000);
  afterAll(() => db.close());

  it('anon reads only the public price list, and nothing else', async () => {
    const r = await db.query<{ table_name: string; privilege_type: string }>(
      `select table_name, privilege_type from information_schema.role_table_grants where table_schema='public' and grantee='anon'`);
    expect(r.rows).toEqual([{ table_name: 'plan_prices', privilege_type: 'SELECT' }]);
  });

  it('server-only tables have no grant and no policy for the client roles', async () => {
    const g = await db.query<{ table_name: string }>(
      `select distinct table_name from information_schema.role_table_grants
       where table_schema='public' and grantee in ('anon','authenticated','public') and table_name = any($1)`, [serverOnly]);
    expect(g.rows).toEqual([]);
    const p = await db.query<{ tablename: string }>(`select tablename from pg_policies where schemaname='public' and tablename = any($1)`, [serverOnly]);
    expect(p.rows).toEqual([]);
  });

  it('every other table has a policy, and each policy is scoped to the user or is read-only catalog', async () => {
    const tables = await db.query<{ tablename: string }>(`select tablename from pg_tables where schemaname='public'`);
    const policies = await db.query<{ tablename: string; cmd: string; qual: string | null; with_check: string | null }>(
      `select tablename, cmd, qual, with_check from pg_policies where schemaname='public'`);
    const clientTables = tables.rows.map((t) => t.tablename).filter((t) => !serverOnly.includes(t));
    expect(clientTables.filter((t) => !policies.rows.some((p) => p.tablename === t))).toEqual([]);
    // A write policy must never be open: it has to mention the caller (auth.uid() or a helper that does).
    const open = policies.rows.filter((p) => p.cmd !== 'SELECT' && !/auth\.uid\(\)|is_admin|owns_|\bhas_access\b|exists/i.test(`${p.qual ?? ''} ${p.with_check ?? ''}`));
    expect(open).toEqual([]);
  });
});

describe('edge functions authenticate every caller', () => {
  const dir = join(ROOT, 'supabase/functions');
  const fns = readdirSync(dir).filter((n) => existsSync(join(dir, n, 'index.ts')));
  const src = (n: string) => readFileSync(join(dir, n, 'index.ts'), 'utf8');

  // How each function proves who is calling. A new function must be added here on purpose.
  const userJwt = ['barcode-lookup', 'coach-chat', 'community-post', 'delete-account', 'export-data', 'generate-plan', 'meal-draft', 'scan-food', 'stripe-checkout', 'stripe-portal', 'track-event', 'weekly-checkin', 'workout-feedback'];
  const serviceKey = ['daily-maintenance', 'send-reminders', 'stripe-reconcile', 'weekly-adapt'];
  const signature = ['stripe-webhook'];

  it('every function is classified', () => {
    expect([...userJwt, ...serviceKey, ...signature].sort()).toEqual([...fns].sort());
  });
  it('user functions verify the JWT server-side', () => {
    for (const n of userJwt) expect(src(n), n).toMatch(/auth\.getUser\(/);
  });
  it('scheduled functions require the service key as bearer token', () => {
    for (const n of serviceKey) expect(src(n), n).toMatch(/Authorization'\) !== `Bearer \$\{key\}`/);
  });
  it('the Stripe webhook verifies the signature before doing anything and is idempotent by event.id', () => {
    const s = src('stripe-webhook');
    const verify = s.indexOf('verifyStripeSignature(');
    const dedupe = s.indexOf("from('stripe_events').insert({ id: event.id");
    const handle = s.indexOf('handleStripeEvent(');
    expect(verify).toBeGreaterThan(-1);
    expect(dedupe).toBeGreaterThan(verify);
    expect(handle).toBeGreaterThan(dedupe);
    expect(s).toMatch(/req\.text\(\)/); // the signature covers the raw body
  });
  it('the service-role key is read only from the function environment, never hardcoded', () => {
    for (const n of fns) expect(src(n), n).not.toMatch(/service_role['"]?\s*[:=]\s*['"]ey/);
  });
});

describe('generate-plan is rate limited server-side', () => {
  const s = readFileSync(join(ROOT, 'supabase/functions/generate-plan/index.ts'), 'utf8');
  it('returns the running job instead of starting another (double taps, reloads)', () => expect(s).toMatch(/Already on it/));
  it('applies the tier and monthly quota before creating a job', () => {
    const decide = s.indexOf('decideGeneration(');
    const insert = s.indexOf(".from('generation_jobs')\n    .insert(");
    expect(decide).toBeGreaterThan(-1);
    expect(insert).toBeGreaterThan(decide);
  });
});
