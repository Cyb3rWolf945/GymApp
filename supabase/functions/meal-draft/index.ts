// Edge Function: meal-draft. POST { request, slotName, slotKcal } with the user's JWT -> a meal that no library recipe matched, built from
// OUR ingredients and saved as a draft the app reads like a recipe:
//   200 { draft: { slug, name, source, kcal, proteinG, carbsG, fatG, allergens, diet, items, instructions } }
//   400 bad request   401 sign in   402 no plan with meals   422 no result   429 monthly cap or quota   451 the text was not accepted
// Order: the deterministic builder first (no model); then, within the cap (5 a month) and the monthly generation quota, one planner call.
// The typed text reaches a model only inside <user_request> tags, after the guardrail pre-filter; the model answers with JSON Schema and
// every number, allergen and the diet are worked out here from the catalogue (`validateDraft`). Model ids come from models.config.ts.
// The model profile follows MODEL_PROFILE (free models on dev: synthetic data only; paid ones need APP_ENV=production too).
import { createClient } from '@supabase/supabase-js';
import { type AiCallLog, OnboardingSchema, aiCallRow, callStructured, getRuntimeModelProfile, guardrailRow, runGuardrails } from '../../../packages/shared/src/ai/index.ts';
import { summarizeSubscription } from '../../../packages/shared/src/payments/index.ts';
import { type CatalogIngredient, type SavedDraft, MealDraftModelSchema, buildMealDraft } from '../../../packages/shared/src/plan/mealDraft.ts';
import { namesOf } from '../../../packages/shared/src/plan/foodPreferences.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const CALL_TIMEOUT_MS = 40_000;
const LIGHT_TIMEOUT_MS = 15_000;

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const body = (await req.json().catch(() => ({}))) as { request?: unknown; slotName?: unknown; slotKcal?: unknown };
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: 'Sign in to continue.' });

  // The allergens, diet and foods to avoid come from the database, never from the request.
  const [{ data: prof }, { data: prefs }] = await Promise.all([
    admin.from('profiles').select('onboarding').eq('user_id', user.id).maybeSingle(),
    admin.from('food_preferences').select('kind,name').eq('user_id', user.id),
  ]);
  const ob = OnboardingSchema.safeParse((prof as { onboarding?: unknown } | null)?.onboarding ?? {});
  const onboarding = ob.success ? ob.data : OnboardingSchema.parse({});
  const profile = {
    diet: onboarding.diet,
    allergens: onboarding.allergens,
    avoids: [...namesOf((prefs ?? []) as { kind: 'like' | 'avoid' | 'favourite'; name: string }[], 'avoid'), ...onboarding.dislikes],
  };

  const modelProfile = getRuntimeModelProfile(Deno.env.get('MODEL_PROFILE'), Deno.env.get('APP_ENV'));
  const cfg = {
    profile: modelProfile,
    apiKey: Deno.env.get('OPENROUTER_API_KEY') ?? 'proxy-injected',
    log: async (l: AiCallLog) => {
      await admin.from('ai_call_logs').insert(aiCallRow(l)); // metadata only: never prompts or output
    },
  };

  const outcome = await buildMealDraft(
    {
      now: () => new Date(),
      tierOf: async (userId) => {
        const { data } = await admin.from('entitlements').select('tier,status,current_period_end').eq('user_id', userId).maybeSingle();
        return summarizeSubscription(data as never).tier as never;
      },
      usage: async (userId, monthStart) => {
        const [drafts, jobs] = await Promise.all([
          admin.from('meal_drafts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('source', 'llm').gte('created_at', monthStart),
          admin.from('generation_jobs').select('id', { count: 'exact', head: true }).eq('user_id', userId).neq('status', 'failed').gte('created_at', monthStart),
        ]);
        return { llmDrafts: drafts.count ?? 0, generations: jobs.count ?? 0 };
      },
      catalog: async () => {
        const { data } = await admin.from('ingredients').select('id,name,category,allergens,kcal_per_100g,protein_per_100g,carbs_per_100g,fat_per_100g').not('kcal_per_100g', 'is', null).limit(5000);
        return ((data ?? []) as Record<string, unknown>[]).map((r): CatalogIngredient => ({
          id: String(r.id),
          name: String(r.name),
          category: (r.category as CatalogIngredient['category']) ?? null,
          allergens: (r.allergens as CatalogIngredient['allergens']) ?? [],
          per100: { kcal: Number(r.kcal_per_100g), proteinG: Number(r.protein_per_100g ?? 0), carbsG: Number(r.carbs_per_100g ?? 0), fatG: Number(r.fat_per_100g ?? 0) },
        }));
      },
      guard: async (request, jobId) => {
        const g = await runGuardrails({
          call: ((c: Parameters<typeof callStructured>[1]) => callStructured(cfg, { ...c, timeoutMs: LIGHT_TIMEOUT_MS })) as never,
          fields: { notes: request },
          userId: user.id,
          jobId,
        });
        if (g.events.length > 0) await admin.from('guardrail_events').insert(g.events.map((e) => guardrailRow(user.id, jobId, e)));
        // Blocked, dropped or unclassified: nothing is left to send. A medical red flag also empties the text (it never reaches the planner).
        return g.notes.trim() ? g.notes : null;
      },
      startJob: async (userId) => {
        const { data, error } = await admin.from('generation_jobs').insert({ user_id: userId, kind: 'meal_draft', status: 'running' }).select('id').single();
        if (error || !data) throw new Error('Could not start the job.');
        return String((data as { id: string }).id);
      },
      finishJob: async (jobId, status) => {
        await admin.from('generation_jobs').update({ status, finished_at: new Date().toISOString() }).eq('id', jobId);
      },
      askModel: ({ system, user: message, jobId }) => callStructured(cfg, { role: 'planner', schemaName: 'meal_draft', schema: MealDraftModelSchema, system, user: message, userId: user.id, jobId, timeoutMs: CALL_TIMEOUT_MS }),
      save: async (userId, d): Promise<SavedDraft> => {
        const slug = `draft-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
        const row = {
          user_id: userId,
          slug,
          name: d.draft.name.trim(),
          request: d.request,
          source: d.source,
          slot_name: d.slotName.slice(0, 30),
          instructions: d.draft.instructions,
          items: d.facts.items,
          diet: d.facts.diet,
          allergens: d.facts.allergens,
          kcal: d.facts.kcal,
          protein_g: d.facts.proteinG,
          carbs_g: d.facts.carbsG,
          fat_g: d.facts.fatG,
        };
        const { error } = await admin.from('meal_drafts').insert(row as never);
        if (error) throw error;
        return { slug, name: row.name, source: d.source, facts: d.facts, instructions: d.draft.instructions };
      },
    },
    user.id,
    { request: body.request, slotName: typeof body.slotName === 'string' ? body.slotName : 'Meal', slotKcal: Number(body.slotKcal), profile },
  );

  if (outcome.kind === 'ok') {
    const d = outcome.draft;
    return json(200, {
      draft: {
        slug: d.slug, name: d.name, source: d.source, kcal: d.facts.kcal, proteinG: d.facts.proteinG, carbsG: d.facts.carbsG, fatG: d.facts.fatG,
        allergens: d.facts.allergens, diet: d.facts.diet, items: d.facts.items, instructions: d.instructions,
      },
    });
  }
  if (outcome.kind === 'bad_request') return json(400, { error: 'Describe the meal in a few words.' });
  if (outcome.kind === 'refused') {
    if (outcome.reason === 'no_plan') return json(402, { error: 'Making new meals comes with the Pro plan.' });
    if (outcome.reason === 'guardrail') return json(451, { error: "We couldn't use that text. Describe the meal with ingredients, like \"chicken wrap with avocado\"." });
    return json(429, { error: "You've used this month's new meals. Pick one of the options instead." });
  }
  return json(422, { error: "We couldn't make a safe meal from that. Try other words." });
}, () => originsFromEnv((k) => Deno.env.get(k))));
