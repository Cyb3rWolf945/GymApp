import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { EXPORT_FILES, EXPORT_TABLES, readZip } from '../../../packages/shared/src/legal/index';
import { en } from '../../mobile/src/copy/en';
import { button, openSettingsRow, signedInWithPlan } from '../support/app';

const d = en.home.data;

test('Settings → Export my data downloads a ZIP with a CSV for every area; the PDF is a readable summary', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.history = new Date('2026-11-23T10:00:00Z');
  await page.goto('/settings');
  await openSettingsRow(page, en.home.data.title);

  const [zipDownload] = await Promise.all([page.waitForEvent('download'), button(page, d.export).filter({ visible: true }).first().click()]);
  expect(zipDownload.suggestedFilename()).toMatch(/^fuelift-export-\d{4}-\d{2}-\d{2}\.zip$/);
  const files = readZip(new Uint8Array(readFileSync((await zipDownload.path())!)));
  expect(files.map((f) => f.name).sort()).toEqual(['README.txt', ...EXPORT_TABLES.map((t) => EXPORT_FILES[t].file)].sort());
  const text = (name: string) => new TextDecoder().decode(files.find((f) => f.name === name)!.data).replace(/^\uFEFF/, '');
  expect(text('profile.csv').split('\r\n')[0]).toContain('user_id');
  expect(text('body_metrics.csv').split('\r\n')[0]).toContain('weight_kg');
  expect(text('profile.csv')).not.toContain('stripe_');
  await expect(page.getByText(d.exportDone).first()).toBeVisible();

  const [pdfDownload] = await Promise.all([page.waitForEvent('download'), button(page, d.exportPdf).filter({ visible: true }).first().click()]);
  expect(pdfDownload.suggestedFilename()).toMatch(/^fuelift-summary-\d{4}-\d{2}-\d{2}\.pdf$/);
  const pdf = readFileSync((await pdfDownload.path())!);
  expect(pdf.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
  expect(pdf.toString('latin1')).toContain('Your Fuelift data');
});

test('a failed export says so and offers nothing half-downloaded', async ({ page }) => {
  await signedInWithPlan(page);
  await page.route('**/functions/v1/export-data', (route) => route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"x"}' }));
  await page.goto('/settings');
  await openSettingsRow(page, en.home.data.title);
  await button(page, d.export).filter({ visible: true }).first().click();
  await expect(page.getByText(d.exportError).filter({ visible: true }).first()).toBeVisible();
});
