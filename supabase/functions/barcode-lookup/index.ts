// Edge Function: barcode-lookup. POST { barcode } with the user's JWT -> the product's per-100 g nutrition from Open Food Facts.
//   200 { found: true, product }   a product with usable nutrition
//   200 { found: false }           Open Food Facts has no such product (the app offers manual entry)
//   400 { error }                  not a valid EAN-8, EAN-13 or UPC-A code
//   502 { error }                  Open Food Facts did not answer (try again)
// Answers are kept for an hour in memory (per instance), so a product scanned twice is one request upstream. No table,
// no user data sent upstream: only the barcode, with a generic User-Agent.
import { createClient } from '@supabase/supabase-js';
import { type LookupResult, lookupBarcode } from '../../../packages/shared/src/nutrition/index.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const cache = new Map<string, { at: number; value: LookupResult }>();
const upstream = (url: string) => fetch(url, { headers: { 'User-Agent': 'Fuelift/1.0 (food scanner)' }, signal: AbortSignal.timeout(5000) });

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const body = (await req.json().catch(() => ({}))) as { barcode?: unknown };
  if (typeof body.barcode !== 'string' || body.barcode.length > 32) return json(400, { error: "That barcode isn't valid. Check the numbers and try again." });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only: to read the caller from the JWT
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return json(401, { error: 'Sign in to continue.' });

  const result = await lookupBarcode(body.barcode, { fetch: upstream, now: Date.now, cache });
  if (result.status === 'ok') return json(200, { found: true, product: result.product });
  if (result.status === 'not_found') return json(200, { found: false });
  if (result.status === 'invalid') return json(400, { error: "That barcode isn't valid. Check the numbers and try again." });
  return json(502, { error: "Couldn't look that up right now. Try again in a minute." });
}, () => originsFromEnv((k) => Deno.env.get(k))));
