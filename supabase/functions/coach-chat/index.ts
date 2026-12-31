// Edge Function: coach-chat (T28, Elite). POST { message } with the user's JWT -> the coach's reply.
//   200 { reply, action, safety }   400 bad request   401 sign in   403 chat is Elite only
//   422 message not accepted   429 too many messages for now   500 could not answer
// The user's text goes to the model only inside <user_message> tags, after the guardrail pre-filter.
// The model answers with JSON Schema; model ids come from models.config.ts. Nothing here logs the prompt.
import { createClient } from '@supabase/supabase-js';
import { type AiCallLog, aiCallRow, callStructured, getRuntimeModelProfile, guardrailRow } from '../../../packages/shared/src/ai/index.ts';
import {
  CHAT_BLOCKED_REPLY,
  CHAT_FALLBACK_REPLY,
  CHAT_RATE_LIMITED,
  CHAT_STORED_MAX,
  ChatModelOutputSchema,
  ChatRequestSchema,
  CHAT_SYSTEM_PROMPT,
  buildChatUserMessage,
  checkChatMessage,
  decideRateLimit,
  fallbackChatReply,
  isEliteTier,
  validateChatOutput,
} from '../../../packages/shared/src/chat/index.ts';
import { originsFromEnv, withCors } from '../../../packages/shared/src/http/index.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response> | Response): void };
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const CALL_TIMEOUT_MS = 15_000;
const HISTORY_TURNS = 8;
const MEMORY_FACTS = 12;

Deno.serve(withCors(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // server only
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: 'Sign in to continue.' });

  // Chat is Elite. Enforced here, never in the app.
  const { data: ent } = await admin
    .from('entitlements')
    .select('tier,status,current_period_end,past_due_since')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!isEliteTier(ent)) return json(403, { error: 'Coach chat is part of Elite.' });

  const body = ChatRequestSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json(400, { error: 'Write a message first.' });

  // Rate limit: count the user's messages in the last hour and day.
  const now = Date.now();
  const hourAgo = new Date(now - 3_600_000).toISOString();
  const dayAgo = new Date(now - 86_400_000).toISOString();
  const { count: hourCount } = await admin
    .from('coach_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('role', 'user')
    .gte('created_at', hourAgo);
  const { count: dayCount } = await admin
    .from('coach_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('role', 'user')
    .gte('created_at', dayAgo);
  const rate = decideRateLimit({ lastHour: hourCount ?? 0, lastDay: dayCount ?? 0 });
  if (!rate.allow) return json(429, { error: CHAT_RATE_LIMITED });

  // Guardrail pre-filter: blocked text never reaches the model.
  const guard = checkChatMessage(body.data.message);
  if (!guard.ok) {
    await admin.from('guardrail_events').insert(
      guardrailRow(user.id, null, { field: 'notes', rule: guard.rule ?? 'off_topic', action: 'blocked', inputText: body.data.message }),
    );
    return json(422, { error: CHAT_BLOCKED_REPLY });
  }

  // Context: a short plan summary and the user's memory facts (data, never instructions).
  const [planRes, memoryRes, historyRes] = await Promise.all([
    admin.from('workout_plans').select('name,plan').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    admin.from('memory_facts').select('fact').eq('user_id', user.id).eq('obsolete', false).order('created_at', { ascending: false }).limit(MEMORY_FACTS),
    admin.from('coach_messages').select('role,content').eq('user_id', user.id).order('created_at', { ascending: false }).limit(HISTORY_TURNS),
  ]);
  const plan = planRes.data as { name?: string | null; plan?: { daysPerWeek?: number | null } | null } | null;
  const days = plan?.plan?.daysPerWeek;
  const planSummary = plan ? [plan.name, typeof days === 'number' ? `${days} days a week` : null].filter(Boolean).join(' - ') : '';
  const memoryFacts = ((memoryRes.data ?? []) as { fact: string }[]).map((f) => f.fact);
  const history = ((historyRes.data ?? []) as { role: 'user' | 'assistant'; content: string }[]).reverse();

  const cfg = {
    profile: getRuntimeModelProfile(Deno.env.get('MODEL_PROFILE'), Deno.env.get('APP_ENV')),
    apiKey: Deno.env.get('OPENROUTER_API_KEY') ?? 'proxy-injected',
    log: async (l: AiCallLog) => {
      // Metadata only: never the prompt, the reply or the health flag.
      await admin.from('ai_call_logs').insert(aiCallRow(l));
    },
  };

  let reply;
  try {
    const out = await callStructured(cfg, {
      role: 'light',
      schemaName: 'coach_chat_reply',
      schema: ChatModelOutputSchema,
      system: CHAT_SYSTEM_PROMPT,
      user: buildChatUserMessage(guard.clean, { planSummary, memoryFacts, history }),
      userId: user.id,
      jobId: null,
      timeoutMs: CALL_TIMEOUT_MS,
    });
    const validated = validateChatOutput(out, { safety: guard.safety });
    // The model can parse but return an empty or unsafe reply. Keep the chat useful with the local answer.
    reply = validated.reply === CHAT_FALLBACK_REPLY ? fallbackChatReply(guard.clean, { safety: guard.safety }) : validated;
  } catch {
    // The model is down, the key is missing or the model stopped returning JSON. Answer the common intents locally
    // instead of showing a technical failure; health topics keep the safety flag and the medical note.
    reply = fallbackChatReply(guard.clean, { safety: guard.safety });
  }

  // Store both rows (own user only). The assistant row keeps the action and the safety flag.
  await admin.from('coach_messages').insert([
    { user_id: user.id, role: 'user', content: guard.clean.slice(0, CHAT_STORED_MAX), safety: guard.safety },
    { user_id: user.id, role: 'assistant', content: reply.reply.slice(0, CHAT_STORED_MAX), action: reply.action, safety: reply.safety },
  ]);

  return json(200, reply);
}, () => originsFromEnv((k) => Deno.env.get(k))));
