import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Env names the code reads that are provided by the runtime, CI or tooling — not developer configuration,
// so they belong in no .env.example. Documented here so the scan keeps failing on genuinely missing names.
const IGNORED = new Set([
  'NODE_ENV', 'CI',
  'E2E_PORT', 'CHROMIUM_PATH', 'SHOTS_DIR', 'SHOT_NAME', 'SHOT_TAG', 'EVAL_NOTE', 'RUN_LIVE_AI',
  'SUPABASE_ACCESS_TOKEN', 'SUPABASE_PROJECT_REF', 'EXPO_ACCESS_TOKEN',
  'TEAM_C_DRY_RUN', 'TEAM_C_MODEL', 'TEAM_C_PRIORITY',
  'APP_ENV', // set by the deploy (production/anything) inside Edge Functions
  'SUPABASE_URL', // injected at runtime inside Edge Functions (the project URL)
]);

/** The env names in an .env.example file (keys before `=`), ignoring comments. */
function declaredNames(path: string): Set<string> {
  const names = new Set<string>();
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = /^\s*([A-Z][A-Z0-9_]*)\s*=/.exec(line);
    if (m) names.add(m[1]);
  }
  return names;
}

/** Every referenced env name across the tracked source, from the patterns the code uses. */
function referencedNames(): Set<string> {
  const files = execFileSync('git', ['ls-files', 'apps', 'packages', 'supabase/functions', 'scripts'], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => existsSync(f) && /\.(ts|tsx|mjs|js)$/.test(f));
  const names = new Set<string>();
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)|Deno\.env\.get\(['"]([A-Z][A-Z0-9_]*)['"]\)|EXPO_PUBLIC_[A-Z0-9_]+|NEXT_PUBLIC_[A-Z0-9_]+/g)) {
      names.add(m[1] ?? m[2] ?? m[0]);
    }
  }
  return names;
}

describe('.env.example coverage', () => {
  it('lists every env var the code reads (minus the documented runtime-only names)', () => {
    const root = declaredNames('.env.example');
    const admin = declaredNames('apps/admin/.env.example');
    const declared = new Set([...root, ...admin]);
    const missing = [...referencedNames()].filter((n) => !IGNORED.has(n) && !declared.has(n));
    expect(missing.sort()).toEqual([]);
  });
});
