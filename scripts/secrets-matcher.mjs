// Pure matchers for scanning tracked files for committed secrets. No values are ever logged by callers.
import { Buffer } from 'node:buffer';

/** True when a path is a tracked `.env` that is not `.env.example`. */
export function isForbiddenEnvPath(path) {
  const name = path.split('/').pop() ?? path;
  return (name === '.env' || name.startsWith('.env.')) && name !== '.env.example';
}

// A JWT whose payload (base64url-decoded) contains `"role":"service_role"`, e.g. any Supabase service key.
export const JWT_RE = /\beyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;

/** True when `jwt` is a JWT whose decoded payload names a `service_role`. Never logs the token. */
export function hasServiceRole(jwt) {
  const parts = jwt.split('.');
  if (parts.length < 3) return false;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = Buffer.from(b64, 'base64').toString('utf8');
    return payload.includes('"role":"service_role"');
  } catch {
    return false;
  }
}

/** Secrets we must never commit. Each entry returns a match; the caller reports `file:line` without the value. */
export const SECRET_PATTERNS = [
  { name: 'stripe live secret', re: /sk_live_[0-9a-zA-Z]+/ },
  { name: 'stripe restricted live secret', re: /rk_live_[0-9a-zA-Z]+/ },
  { name: 'stripe v1 secret key', re: /sk-or-v1-[0-9a-zA-Z]+/ },
  { name: 'Supabase secret', re: /sb_secret_[0-9a-zA-Z]+/ },
  { name: 'Supabase service key (sbp_)', re: /sbp_[0-9a-f]{40}/i },
];

/**
 * Scan one file's lines for secrets. Returns an array of `{ line, pattern }` entries (line is 1-based);
 * never includes the matched text.
 */
export function findSecrets(content, path) {
  const hits = [];
  if (isForbiddenEnvPath(path)) {
    // The file itself is the finding; report it once on line 1.
    return [{ line: 1, pattern: 'tracked .env file' }];
  }
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    for (const p of SECRET_PATTERNS) {
      if (p.re.test(lines[i])) hits.push({ line: i + 1, pattern: p.name });
    }
    for (const m of lines[i].matchAll(JWT_RE)) {
      if (hasServiceRole(m[0])) hits.push({ line: i + 1, pattern: 'service_role JWT' });
    }
  }
  return hits;
}
