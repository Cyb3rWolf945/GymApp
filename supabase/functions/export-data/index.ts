// Edge Function: export-data. POST { format } with the user's JWT -> everything we hold about them (GDPR access and
// portability): `zip` (default) is a ZIP of CSV files, `pdf` a readable summary, `csv-text` all the CSV files as one
// text (phones share it as a message). Only the caller's own rows; the table list is checked against the schema in tests.
import { createClient } from '@supabase/supabase-js';
import { EXPORT_TABLES, buildExport, buildCsvText, buildExportZip, buildSummaryPdf } from '../../../packages/shared/src/legal/index.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const body = (await req.json().catch(() => ({}))) as { format?: unknown };
  const format = body.format ?? 'zip';
  if (format !== 'zip' && format !== 'pdf' && format !== 'csv-text') return json(400, { error: 'Unknown format.' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: 'Sign in to continue.' });

  const tables: Record<string, unknown[] | null> = {};
  for (const t of EXPORT_TABLES) {
    // `user_id = caller` is the only filter: never another person's rows.
    const { data, error } = await admin.from(t).select('*').eq('user_id', user.id).limit(50_000);
    if (error) return json(500, { error: "Couldn't build your export. Try again in a minute." });
    tables[t] = data;
  }
  const exp = buildExport(user.id, user.email ?? null, tables);
  const day = exp.exportedAt.slice(0, 10);
  const headers = { 'Cache-Control': 'no-store' };
  // `application/octet-stream` and `application/pdf` come back to the app as a Blob (a ZIP type would be read as text).
  if (format === 'pdf') return new Response(buildSummaryPdf(exp), { headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="fuelift-summary-${day}.pdf"` } });
  if (format === 'csv-text') return new Response(buildCsvText(exp), { headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(buildExportZip(exp), { headers: { ...headers, 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="fuelift-export-${day}.zip"` } });
}, () => originsFromEnv((k) => Deno.env.get(k))));
