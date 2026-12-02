import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// react-native-svg renders a real <svg> on the web and forwards unknown props to it, so React warns about the React Native only
// accessibility props there ("does not recognize the `importantForAccessibility` prop"). Put those on a View around the SVG.
const root = join(__dirname, '..', '..');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' ? [] : files(p);
    return /\.tsx$/.test(n) ? [p] : [];
  });

describe('react-native-svg elements', () => {
  it('carry no React Native only accessibility props (importantForAccessibility, accessibilityElementsHidden)', () => {
    const bad: string[] = [];
    for (const f of [...files(join(root, 'app')), ...files(join(root, 'src'))]) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/<(Svg|Path|G|Circle|Rect|Line|Defs|Stop|LinearGradient)\b[^>]*?\b(importantForAccessibility|accessibilityElementsHidden)\b/gs)) bad.push(`${f.replace(root, '')}: <${m[1]} … ${m[2]}`);
    }
    expect(bad).toEqual([]);
  });
});
