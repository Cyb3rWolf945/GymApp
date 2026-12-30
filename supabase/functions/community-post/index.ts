// Edge Function: community-post. POST { kind, title, detail?, text?, id? } with the user's JWT -> writes (or, with an id, edits)
// the caller's own Community post. The words pass the guardrail before anything is saved; a blocked post is never stored.
//   200 { id }   400 bad request   401 sign in   404 not your post   422 the text holds health details
//   429 too many posts or tries today   451 the text was not accepted
// The model reads the text only inside <field> tags and answers with JSON Schema; model ids come from models.config.ts.
import { createClient } from '@supabase/supabase-js';
import { type AiCallLog, aiCallRow, callStructured, getRuntimeModelProfile, guardrailRow } from '../../../packages/shared/src/ai/index.ts';
import { CHECKS_PER_DAY, PostSchema, checkPost, submitPost } from '../../../packages/shared/src/community/index.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const CALL_TIMEOUT_MS = 15_000;

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: 'Sign in to continue.' });
  const body = PostSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json(400, { error: 'That post is not complete.' });
  const post = body.data;

  const cfg = {
    profile: getRuntimeModelProfile(Deno.env.get('MODEL_PROFILE'), Deno.env.get('APP_ENV')),
    apiKey: Deno.env.get('OPENROUTER_API_KEY') ?? 'proxy-injected',
    log: async (l: AiCallLog) => {
      await admin.from('ai_call_logs').insert(aiCallRow(l)); // metadata only: never prompts or output
    },
  };
  const jobId = crypto.randomUUID();

  const outcome = await submitPost(post, {
    owns: async (id) => {
      const { data } = await admin.from('community_posts').select('id').eq('id', id).eq('user_id', user.id).maybeSingle();
      return !!data;
    },
    postsToday: async () => {
      const since = new Date(Date.now() - 86_400_000).toISOString();
      const { count } = await admin.from('community_posts').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
      return count ?? 0;
    },
    takeCheck: async () => {
      const { data, error } = await admin.rpc('community_take_check', { p_user: user.id, p_max: CHECKS_PER_DAY });
      return !error && data === true; // fail closed: no count, no model call
    },
    check: (p) => checkPost(((c: Parameters<typeof callStructured>[1]) => callStructured(cfg, { ...c, timeoutMs: CALL_TIMEOUT_MS })) as never, p, { userId: user.id, jobId }),
    logBlocked: async (event) => {
      await admin.from('guardrail_events').insert(guardrailRow(user.id, null, event));
    },
    save: async (id, row) => {
      const { data, error } = id
        ? await admin.from('community_posts').update(row).eq('id', id).eq('user_id', user.id).select('id').maybeSingle() // own posts only
        : await admin.from('community_posts').insert({ ...row, user_id: user.id }).select('id').single();
      // 23514: the database's check against health fields.
      if (error) return error.code === '23514' ? 'health' : 'failed';
      return data ? { id: (data as { id: string }).id } : 'missing';
    },
  });
  return outcome.status === 200 ? json(200, { id: outcome.id }) : json(outcome.status, { error: outcome.error });
}, () => originsFromEnv((k) => Deno.env.get(k))));
