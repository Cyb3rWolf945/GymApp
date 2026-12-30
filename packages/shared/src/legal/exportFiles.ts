import { EXPORT_TABLES, type ExportTable, type UserExport } from './export.ts';
import { toCsv } from './csv.ts';
import { createPdf, type PdfLine } from './pdf.ts';
import { createZip, type ZipFile } from './zip.ts';

// The export as files: a ZIP with one CSV per table (headers, ISO dates) and a README, and a readable summary (PDF or text)
// of the same data. The JSON document from `buildExport` stays the single source for both.

export type ExportArea = 'Profile' | 'Consents' | 'Subscription' | 'Body metrics' | 'Check-ins' | 'Plans' | 'Workouts and sets' | 'Swaps' | 'Food' | 'Memory' | 'Activity';

/** Which CSV file and which area each exported table belongs to. */
export const EXPORT_FILES: Record<ExportTable, { file: string; area: ExportArea; title: string }> = {
  profiles: { file: 'profile.csv', area: 'Profile', title: 'Profile' },
  entitlements: { file: 'subscription.csv', area: 'Subscription', title: 'Subscription' },
  consent_records: { file: 'consents.csv', area: 'Consents', title: 'Consents' },
  body_metrics: { file: 'body_metrics.csv', area: 'Body metrics', title: 'Body weight' },
  weekly_checkins: { file: 'check_ins.csv', area: 'Check-ins', title: 'Weekly check-ins' },
  workout_plans: { file: 'workout_plans.csv', area: 'Plans', title: 'Workout plans' },
  workout_days: { file: 'workout_days.csv', area: 'Plans', title: 'Workout days' },
  planned_exercises: { file: 'planned_exercises.csv', area: 'Plans', title: 'Planned exercises' },
  nutrition_plans: { file: 'nutrition_plans.csv', area: 'Plans', title: 'Nutrition plans' },
  meals: { file: 'meals.csv', area: 'Plans', title: 'Meals' },
  generation_jobs: { file: 'plan_jobs.csv', area: 'Plans', title: 'Plan generation' },
  workout_sessions: { file: 'workouts.csv', area: 'Workouts and sets', title: 'Workouts' },
  set_logs: { file: 'sets.csv', area: 'Workouts and sets', title: 'Sets' },
  plan_swaps: { file: 'exercise_swaps.csv', area: 'Swaps', title: 'Exercise swaps' },
  exercise_edits: { file: 'exercise_edits.csv', area: 'Plans', title: 'Sets and reps you changed' },
  meal_swaps: { file: 'meal_swaps.csv', area: 'Swaps', title: 'Meal swaps' },
  meal_ingredient_edits: { file: 'meal_ingredient_swaps.csv', area: 'Swaps', title: 'Ingredients you swapped' },
  food_preferences: { file: 'food_preferences.csv', area: 'Food', title: 'Food preferences' },
  meal_drafts: { file: 'meal_drafts.csv', area: 'Food', title: 'Meals you asked for' },
  food_logs: { file: 'food_logs.csv', area: 'Food', title: 'Food you logged' },
  water_logs: { file: 'water_logs.csv', area: 'Food', title: 'Water you logged' },
  shopping_list_items: { file: 'shopping_list.csv', area: 'Food', title: 'Shopping list' },
  community_posts: { file: 'community_posts.csv', area: 'Activity', title: 'Your Community posts' },
  community_reactions: { file: 'community_reactions.csv', area: 'Activity', title: 'Your reactions' },
  community_reports: { file: 'community_reports.csv', area: 'Activity', title: 'Posts you reported' },
  community_checks: { file: 'community_checks.csv', area: 'Activity', title: 'Community post checks' },
  coach_messages: { file: 'coach_messages.csv', area: 'Activity', title: 'Coach chat messages' },
  memory_facts: { file: 'memory_facts.csv', area: 'Memory', title: 'Memory facts' },
  push_tokens: { file: 'devices.csv', area: 'Activity', title: 'Devices for reminders' },
  notifications: { file: 'notifications.csv', area: 'Activity', title: 'Your notifications' },
  guardrail_events: { file: 'safety_events.csv', area: 'Activity', title: 'Safety events' },
  analytics_events: { file: 'analytics_events.csv', area: 'Activity', title: 'Usage events' },
  ai_call_logs: { file: 'ai_calls.csv', area: 'Activity', title: 'AI calls' },
};

const rowsOf = (exp: UserExport, t: ExportTable) => exp.data[t] as Record<string, unknown>[];

export function readmeText(exp: UserExport): string {
  const byArea = new Map<ExportArea, string[]>();
  for (const t of EXPORT_TABLES) {
    const { area, file } = EXPORT_FILES[t];
    byArea.set(area, [...(byArea.get(area) ?? []), `${file} (${rowsOf(exp, t).length} rows)`]);
  }
  return [
    'Your Fuelift data',
    `Exported on ${exp.exportedAt}`,
    '',
    'One CSV file per kind of data, each with a header row and dates in ISO 8601 (UTC). Text is UTF-8.',
    'Nothing from other people is in here, and no passwords, payment details or device tokens.',
    '',
    ...[...byArea.entries()].flatMap(([area, files]) => [`${area}:`, ...files.map((f) => `  ${f}`)]),
    '',
  ].join('\r\n');
}

/** The CSV files and the README, one CSV for every exported table (an empty one still has its header). */
export function buildCsvFiles(exp: UserExport): ZipFile[] {
  const enc = new TextEncoder();
  const files: ZipFile[] = [{ name: 'README.txt', data: enc.encode(readmeText(exp)) }];
  for (const t of EXPORT_TABLES) files.push({ name: EXPORT_FILES[t].file, data: enc.encode('﻿' + toCsv(rowsOf(exp, t))) }); // BOM: Excel reads UTF-8
  return files;
}

export const buildExportZip = (exp: UserExport, now = new Date()): Uint8Array => createZip(buildCsvFiles(exp), now);

/** All the CSV files as one text, each under a `# file name` line: what a phone can share as a message (it has no file picker for a ZIP). */
export const buildCsvText = (exp: UserExport): string =>
  buildCsvFiles(exp).filter((f) => f.name.endsWith('.csv')).map((f) => `# ${f.name}\r\n${new TextDecoder().decode(f.data).replace(/^\uFEFF/, '')}`).join('\r\n');

/** Most rows per table in the readable summary; the CSV files have all of them. */
export const SUMMARY_ROW_LIMIT = 200;

const isNoise = (k: string) => k === 'id' || k === 'user_id' || k.endsWith('_id');
const show = (v: unknown): string => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

export function buildSummaryLines(exp: UserExport): PdfLine[] {
  const lines: PdfLine[] = [
    { text: 'Your Fuelift data', style: 'title' },
    { text: `Exported on ${exp.exportedAt}${exp.email ? ` for ${exp.email}` : ''}.`, style: 'muted' },
    { text: 'This is a readable summary of the same data as the CSV files. The CSV files are the complete, machine-readable copy.', style: 'muted' },
  ];
  let area: ExportArea | null = null;
  for (const t of EXPORT_TABLES) {
    const meta = EXPORT_FILES[t];
    if (meta.area !== area) {
      area = meta.area;
      lines.push({ text: area, style: 'heading' });
    }
    const rows = rowsOf(exp, t);
    lines.push({ text: `${meta.title}: ${rows.length === 0 ? 'nothing yet' : `${rows.length} ${rows.length === 1 ? 'row' : 'rows'}`}`, style: 'body' });
    for (const r of rows.slice(0, SUMMARY_ROW_LIMIT)) {
      const parts = Object.entries(r).filter(([k, v]) => !isNoise(k) && show(v) !== '').map(([k, v]) => `${k}: ${show(v)}`);
      lines.push({ text: `- ${parts.join(' | ')}`, style: 'muted' });
    }
    if (rows.length > SUMMARY_ROW_LIMIT) lines.push({ text: `... and ${rows.length - SUMMARY_ROW_LIMIT} more rows in ${meta.file}.`, style: 'muted' });
  }
  return lines;
}

export const buildSummaryPdf = (exp: UserExport): Uint8Array => createPdf('Your Fuelift data', buildSummaryLines(exp));
