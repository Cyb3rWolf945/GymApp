import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_WEIGHT, SF_SYMBOLS, sfSymbolFor } from './iconMap';

// The glyph names Ionicons has: the screens name icons with these, and iOS draws the matching SF Symbol.
import glyphs from '../../../../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';

const ROOT = join(__dirname, '../..');
function sources(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n === '.web') continue;
    const f = join(dir, n);
    if (statSync(f).isDirectory()) sources(f, out);
    else if (/\.tsx?$/.test(f) && !/\.test\./.test(f)) out.push(f);
  }
  return out;
}

describe('icon set', () => {
  it('every Ionicons name used by a screen or component has an SF Symbol for iOS', () => {
    const known = new Set(Object.keys(glyphs));
    const used = new Set<string>();
    for (const f of [...sources(join(ROOT, 'src')), ...sources(join(ROOT, 'app'))]) {
      for (const m of readFileSync(f, 'utf8').matchAll(/['"]([a-z][a-z0-9-]+)['"]/g)) if (known.has(m[1]!) && m[1]!.length > 3) used.add(m[1]!);
    }
    expect(used.size).toBeGreaterThan(50);
    expect([...used].filter((n) => !sfSymbolFor(n)).sort()).toEqual([]);
  });
  it('maps to SF Symbol names (dotted lowercase), never to an Ionicons name', () => {
    for (const [name, symbol] of Object.entries(SF_SYMBOLS)) {
      expect(symbol, name).toMatch(/^[a-z0-9]+(\.[a-z0-9]+)*$/);
      expect(Object.keys(glyphs), name).toContain(name); // a stale entry for a name Ionicons no longer has
    }
  });
  it('an unknown name has no symbol (the Ionicons glyph is drawn), and every icon uses one weight', () => {
    expect(sfSymbolFor('definitely-not-an-icon')).toBeNull();
    expect(ICON_WEIGHT).toBe('regular');
  });
});
