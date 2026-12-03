#!/usr/bin/env node
// Scan every tracked file for committed secrets. Exits 1 (listing `file:line`, never the value) on any finding.
// Usage: node scripts/check-secrets.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findSecrets } from './secrets-matcher.mjs';

const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);

const findings = [];
for (const path of files) {
  let content;
  try {
    content = readFileSync(path, 'utf8');
  } catch {
    continue; // binary or unreadable: not a text secret.
  }
  for (const hit of findSecrets(content, path)) {
    findings.push(`${path}:${hit.line} (${hit.pattern})`);
  }
}

if (findings.length) {
  console.error('Secrets found in tracked files:');
  for (const f of findings) console.error(`  ${f}`);
  process.exit(1);
}
console.log('No secrets found.');
