import { describe, expect, it } from 'vitest';
import { LEGAL_DOCS, LEGAL_KINDS, LEGAL_VERSIONS, REVIEW_NOTICE, legalDoc } from './docs.ts';
import { NOTIFICATIONS_CONSENT_VERSION, consentRows } from './consents.ts';
import { EXPORT_TABLES, buildExport } from './export.ts';
import { csvColumns, toCsv } from './csv.ts';
import { EXPORT_FILES, SUMMARY_ROW_LIMIT, buildExportZip, buildCsvText, buildSummaryPdf, buildSummaryLines } from './exportFiles.ts';
import { createPdf, wrapText } from './pdf.ts';
import { readZip } from './zip.ts';

describe('legal documents', () => {
  it('has terms, privacy and health disclaimer, each marked as a template for legal review', () => {
    expect([...LEGAL_KINDS]).toEqual(['terms', 'privacy', 'health']);
    for (const kind of LEGAL_KINDS) {
      const d = LEGAL_DOCS[kind];
      expect(d.reviewNotice).toBe(REVIEW_NOTICE);
      expect(d.reviewNotice.toLowerCase()).toContain('legal review');
      expect(d.version).toBe(LEGAL_VERSIONS[kind]);
      expect(d.sections.length).toBeGreaterThan(2);
      for (const s of d.sections) expect(s.body.length, `${kind}/${s.heading}`).toBeGreaterThan(20);
    }
  });
  it('privacy policy covers health data consent, processors, retention and the user rights', () => {
    const text = LEGAL_DOCS.privacy.sections.map((s) => `${s.heading} ${s.body}`).join(' ').toLowerCase();
    for (const word of ['health data', 'explicit consent', 'stripe', 'supabase', 'delete your account', 'download']) expect(text, word).toContain(word);
  });
  it('looks documents up by route name and rejects unknown ones', () => {
    expect(legalDoc('privacy')?.title).toBe('Privacy policy');
    expect(legalDoc('cookies')).toBeNull();
    expect(legalDoc('__proto__')).toBeNull();
  });
});

describe('consentRows', () => {
  const all = { terms: true, privacy: true, healthData: true, disclaimer: true, notifications: false };
  const now = new Date('2026-12-01T10:00:00Z');
  it('records each consent with the version of the text and the time', () => {
    const rows = consentRows('u1', all, now);
    expect(rows.map((r) => [r.kind, r.version, r.accepted])).toEqual([
      ['terms', LEGAL_VERSIONS.terms, true],
      ['privacy', LEGAL_VERSIONS.privacy, true],
      ['health_data', LEGAL_VERSIONS.privacy, true],
      ['disclaimer', LEGAL_VERSIONS.health, true],
      ['notifications', NOTIFICATIONS_CONSENT_VERSION, false],
    ]);
    expect(new Set(rows.map((r) => r.accepted_at))).toEqual(new Set(['2026-12-01T10:00:00.000Z']));
    expect(rows.every((r) => r.user_id === 'u1')).toBe(true);
  });
  it('records the tracking choice only when the visitor made one, accepted or not', () => {
    expect(consentRows('u1', all, now).some((r) => r.kind === 'marketing')).toBe(false);
    expect(consentRows('u1', all, now, true).at(-1)).toMatchObject({ kind: 'marketing', version: '1', accepted: true });
    expect(consentRows('u1', all, now, false).at(-1)).toMatchObject({ kind: 'marketing', accepted: false });
  });
  it('never records a required consent that was not given, but always records the notification choice', () => {
    const rows = consentRows('u1', { ...all, healthData: false, notifications: true }, now);
    expect(rows.map((r) => r.kind)).toEqual(['terms', 'privacy', 'disclaimer', 'notifications']);
    expect(rows.at(-1)?.accepted).toBe(true);
  });
});

describe('buildExport', () => {
  it('has a key for every exported table, hides Stripe ids, and keeps the rest', () => {
    const out = buildExport(
      'u1',
      'a@b.co',
      { profiles: [{ user_id: 'u1', height_cm: 180 }], entitlements: [{ user_id: 'u1', tier: 'pro', stripe_customer_id: 'cus_1', stripe_subscription_id: 'sub_1' }] },
      new Date('2026-12-01T10:00:00Z'),
    );
    expect(Object.keys(out.data).sort()).toEqual([...EXPORT_TABLES].sort());
    expect(out.data.profiles).toEqual([{ user_id: 'u1', height_cm: 180 }]);
    expect(out.data.entitlements).toEqual([{ user_id: 'u1', tier: 'pro' }]);
    expect(out.data.set_logs).toEqual([]);
    expect(out).toMatchObject({ userId: 'u1', email: 'a@b.co', exportedAt: '2026-12-01T10:00:00.000Z' });
  });
});

describe('export files (CSV ZIP and readable summary)', () => {
  const exp = buildExport(
    'u1',
    'a@b.co',
    {
      profiles: [{ user_id: 'u1', display_name: 'Ana, "A"', height_cm: 180, created_at: '2026-12-01T10:00:00Z' }],
      body_metrics: [{ id: 1, user_id: 'u1', weight_kg: -1, logged_at: '2026-12-01T09:00:00Z', note: '=SUM(A1)' }],
      push_tokens: [{ user_id: 'u1', token: 'ExponentPushToken[secret-secret]', enabled: true }],
      set_logs: Array.from({ length: SUMMARY_ROW_LIMIT + 5 }, (_, i) => ({ id: i, user_id: 'u1', reps: 5, weight_kg: 100 })),
    },
    new Date('2026-12-02T10:00:00Z'),
  );

  it('csv: header first, quotes doubled, ISO dates kept, formulas defused, JSON for objects, nothing for null', () => {
    const csv = toCsv([{ a: 'x,y', b: 'say "hi"', c: new Date('2026-12-01T10:00:00Z'), d: { k: 1 }, e: null, f: '=1+1', g: '-12.5' }]);
    expect(csv).toBe('a,b,c,d,e,f,g\r\n"x,y","say ""hi""",2026-12-01T10:00:00.000Z,"{""k"":1}",,\'=1+1,-12.5\r\n');
    expect(toCsv([], ['a', 'b'])).toBe('a,b\r\n');
    expect(csvColumns([{ a: 1 }, { a: 2, b: 3 }])).toEqual(['a', 'b']);
  });

  it('the ZIP has a CSV for every exported table plus a README, with the right columns, and reads back intact', () => {
    const files = readZip(buildExportZip(exp));
    expect(files.map((f) => f.name).sort()).toEqual(['README.txt', ...EXPORT_TABLES.map((t) => EXPORT_FILES[t].file)].sort());
    const text = (name: string) => new TextDecoder().decode(files.find((f) => f.name === name)!.data).replace(/^\uFEFF/, '');
    expect(text('profile.csv').split('\r\n')[0]).toBe('user_id,display_name,height_cm,created_at');
    expect(text('profile.csv').split('\r\n')[1]).toBe('u1,"Ana, ""A""",180,2026-12-01T10:00:00Z');
    expect(text('body_metrics.csv').split('\r\n')[0]).toBe('id,user_id,weight_kg,logged_at,note');
    expect(text('body_metrics.csv')).toContain("'=SUM(A1)");
    expect(text('workouts.csv')).toBe('\r\n'); // an empty area is still a file (an empty header)
    expect(text('sets.csv').split('\r\n').length).toBe(SUMMARY_ROW_LIMIT + 5 + 2);
    expect(text('README.txt')).toContain('profile.csv (1 rows)');
  });

  it('never has a device token, and every area is covered by a table', () => {
    const files = readZip(buildExportZip(exp));
    const all = files.map((f) => new TextDecoder().decode(f.data)).join('\n');
    expect(all).not.toContain('secret-secret');
    expect(new Set(EXPORT_TABLES.map((t) => EXPORT_FILES[t].area)).size).toBeGreaterThanOrEqual(8);
  });

  it('zip: rejects a corrupted file', () => {
    const zip = buildExportZip(exp);
    zip[60] = zip[60]! ^ 0xff;
    expect(() => readZip(zip)).toThrow();
    expect(() => readZip(new Uint8Array(10))).toThrow();
  });

  it('pdf: a valid document with pages, a title and the data; long lines wrap; other scripts do not break it', () => {
    const pdf = buildSummaryPdf(exp);
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('startxref');
    const pages = (text.match(/\/Type \/Page /g) ?? []).length;
    expect(pages).toBeGreaterThan(1); // 205 set rows do not fit on one page
    expect(text).toContain(`/Count ${pages}`);
    expect(text).toContain('Your Fuelift data');
    expect(text).toContain('display_name: Ana, "A"'.replace(/([()\\])/g, '\\$1'));
    expect(text).toContain(`and 5 more rows in sets.csv`);
    expect(text).not.toContain('secret-secret');
    expect(() => createPdf('t', [{ text: '日本語 (parens) \\ back' }])).not.toThrow();
    expect(wrapText('a'.repeat(300), 10).every((l) => l.length <= 100)).toBe(true);
  });

  it('the readable summary lists each area once and says when a table is empty', () => {
    const lines = buildSummaryLines(exp);
    expect(lines.filter((l) => l.style === 'heading' && l.text === 'Profile')).toHaveLength(1);
    expect(lines.some((l) => l.text === 'Workouts: nothing yet')).toBe(true);
  });

  it('csv text: every file under a "# name" line, for phones', () => {
    const t = buildCsvText(exp);
    expect(t).toContain('# profile.csv\r\nuser_id,display_name');
    expect(t).toContain('# sets.csv');
    expect(t).not.toContain('README');
    expect(t).not.toContain('secret-secret');
  });
});
