// Edge Function: scan-food. POST { image } (a base64 JPEG, PNG or WebP of at most 1.5 MB) with the user's JWT -> the foods on
// the plate, each with a weight estimate and calories worked out from OUR ingredients table:
//   200 { items: [{ name, grams, confidence, match: { id, name, per100, macros } | null }], left }
//   400 bad photo   401 sign in   402 no plan with scans   413 photo too big   429 monthly quota or too many at once   502 the model failed
// The model only names foods and guesses grams (JSON Schema, then validated); it never supplies calories. The photo is held in
// memory for this request only: it is not stored and not logged; `ai_call_logs` gets the model, tokens, cost and timing (role `vision`).
// The model profile follows MODEL_PROFILE (free models on dev: synthetic photos only; paid ones need APP_ENV=production too).
import { createClient } from '@supabase/supabase-js';
import { type AiCallLog, aiCallRow, callStructured, getRuntimeModelProfile } from '../../../packages/shared/src/ai/index.ts';
import { type CatalogFoodFacts, SCAN_SYSTEM_PROMPT, SCAN_USER_PROMPT, ScanModelSchema, scanFood } from '../../../packages/shared/src/nutrition/index.ts';
import { summarizeSubscription } from '../../../packages/shared/src/payments/index.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const TIMEOUT_MS = 40_000;

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const body = (await req.json().catch(() => ({}))) as { image?: unknown };
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: 'Sign in to continue.' });

  const profile = getRuntimeModelProfile(Deno.env.get('MODEL_PROFILE'), Deno.env.get('APP_ENV'));
  const cfg = {
    profile,
    apiKey: Deno.env.get('OPENROUTER_API_KEY') ?? 'proxy-injected',
    log: async (l: AiCallLog) => {
      await admin.from('ai_call_logs').insert(aiCallRow(l));
    },
  };

  const outcome = await scanFood(
    {
      now: () => new Date(),
      tierOf: async (userId) => {
        const { data } = await admin.from('entitlements').select('tier,status').eq('user_id', userId).maybeSingle();
        return summarizeSubscription(data as { tier?: string; status?: string } | null).tier;
      },
      usage: async (userId, monthStart, minuteStart) => {
        // Only metadata rows of the vision role: how many scans succeeded this month, and how many were tried in the last minute.
        const [month, minute] = await Promise.all([
          admin.from('ai_call_logs').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('role', 'vision').eq('status', 'ok').gte('created_at', monthStart),
          admin.from('ai_call_logs').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('role', 'vision').gte('created_at', minuteStart),
        ]);
        return { month: month.count ?? 0, minute: minute.count ?? 0 };
      },
      catalog: async () => {
        const { data } = await admin.from('ingredients').select('id,name,kcal_per_100g,protein_per_100g,carbs_per_100g,fat_per_100g').not('kcal_per_100g', 'is', null).limit(5000);
        return ((data ?? []) as Record<string, unknown>[]).map((r): CatalogFoodFacts => ({
          id: String(r.id),
          name: String(r.name),
          per100: { kcal: Number(r.kcal_per_100g), proteinG: Number(r.protein_per_100g ?? 0), carbsG: Number(r.carbs_per_100g ?? 0), fatG: Number(r.fat_per_100g ?? 0) },
        }));
      },
      seeFood: (dataUrl) => callStructured(cfg, { role: 'vision', schemaName: 'scan_food', schema: ScanModelSchema, system: SCAN_SYSTEM_PROMPT, user: SCAN_USER_PROMPT, images: [dataUrl], userId: user.id, timeoutMs: TIMEOUT_MS }),
    },
    user.id,
    body.image,
  );

  if (outcome.kind === 'ok') return json(200, { items: outcome.items, left: outcome.left });
  if (outcome.kind === 'bad_image') {
    if (outcome.reason === 'too_large') return json(413, { error: 'That photo is too big. Take it again closer, or choose a smaller one.' });
    return json(400, { error: "That doesn't look like a photo. Try another." });
  }
  if (outcome.kind === 'refused') {
    if (outcome.reason === 'no_plan') return json(402, { error: 'Photo scans come with the Pro plan.' });
    if (outcome.reason === 'monthly') return json(429, { error: "You've used this month's photo scans. Search or scan a barcode instead." });
    return json(429, { error: 'Wait a minute before the next scan.' });
  }
  return json(502, { error: "Couldn't read that photo. Try again, or search for the food." });
}, () => originsFromEnv((k) => Deno.env.get(k))));
