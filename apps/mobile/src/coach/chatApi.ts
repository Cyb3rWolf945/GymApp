// T28 Coach chat: the client for the `coach-chat` Edge Function (see `packages/shared/src/chat`), the history in
// `coach_messages`, the Elite check, and the plan edits an action card applies (swap / move_day).

import { type ChatAction, type ChatResponse, ChatResponseSchema, isEliteTier, isNetworkFailure } from '@gymapp/shared';
import { deleteSwap, recordSwap, saveWeekPlan } from '../plan/api';
import { supabase } from '../supabase';

export type ChatSendResult =
  | { ok: true; response: ChatResponse }
  | { ok: false; kind: 'offline' | 'error' | 'forbidden' | 'rate_limited' | 'rejected' };

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action: ChatAction | null;
  safety: boolean;
  created_at: string;
}

/** True when the signed-in user is on Elite (own row, RLS). The Edge Function enforces it; this only picks the screen. */
export async function fetchIsElite(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('entitlements')
    .select('tier,status,current_period_end,past_due_since')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return false;
  const row = data as { tier?: string | null; status?: string | null; current_period_end?: string | null; past_due_since?: string | null } | null;
  if (!row) return false;
  return isEliteTier({
    tier: (row.tier ?? 'none') as never,
    status: (row.status ?? 'none') as never,
    current_period_end: row.current_period_end ?? null,
    past_due_since: row.past_due_since ?? null,
  });
}

/** The last turns of the conversation (own rows, RLS), oldest first, for the scrollback when the screen opens. */
export async function fetchChatHistory(userId: string, limit = 20): Promise<StoredMessage[]> {
  const { data, error } = await supabase
    .from('coach_messages')
    .select('id,role,content,action,safety,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return ((data ?? []) as StoredMessage[]).reverse();
}

const ERROR_BY_STATUS: Record<number, ChatSendResult> = {
  401: { ok: false, kind: 'error' },
  403: { ok: false, kind: 'forbidden' },
  422: { ok: false, kind: 'rejected' },
  429: { ok: false, kind: 'rate_limited' },
};

/** Send one message to the coach. Never throws: returns what went wrong so the screen can offer retry. */
export async function sendCoachMessage(message: string): Promise<ChatSendResult> {
  try {
    const { data, error, response } = await supabase.functions.invoke('coach-chat', { body: { message } });
    if (error) {
      // No response at all: supabase-js reports this by class name, with a message `isNetworkFailure` can't match.
      if (error.name === 'FunctionsFetchError' || isNetworkFailure(error)) return { ok: false, kind: 'offline' };
      const status = (error as { context?: { status?: number } } | null | undefined)?.context?.status ?? (response as { status?: number } | null | undefined)?.status ?? 0;
      return ERROR_BY_STATUS[status] ?? { ok: false, kind: 'error' };
    }
    const parsed = ChatResponseSchema.safeParse(data);
    if (!parsed.success) return { ok: false, kind: 'error' };
    return { ok: true, response: parsed.data };
  } catch (e) {
    if (isNetworkFailure(e as Parameters<typeof isNetworkFailure>[0])) return { ok: false, kind: 'offline' };
    return { ok: false, kind: 'error' };
  }
}

/** The swap pairs an action card shows: from the payload's `rows`, never from the model's prose. */
export interface SwapRow {
  from: string;
  to: string;
  fromSlug?: string;
  toSlug?: string;
}

export function actionSwapRows(action: ChatAction): SwapRow[] {
  const rows = (action.payload as { rows?: unknown } | undefined)?.rows;
  const list = Array.isArray(rows) ? rows : [];
  const out: SwapRow[] = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const row = r as Record<string, unknown>;
    const from = typeof row.from === 'string' ? row.from.trim() : '';
    const to = typeof row.to === 'string' ? row.to.trim() : '';
    if (!from || !to) continue;
    out.push({
      from,
      to,
      fromSlug: typeof row.fromSlug === 'string' ? row.fromSlug : undefined,
      toSlug: typeof row.toSlug === 'string' ? row.toSlug : undefined,
    });
  }
  return out;
}

/** A movement swap: record each pair on the plan, returning the swap ids so Undo can delete them. */
export async function applyMoveSwaps(userId: string, jobId: string, dayIndex: number, rows: readonly SwapRow[]): Promise<string[] | null> {
  if (!rows.length) return null;
  const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ids: string[] = [];
  for (const row of rows) {
    const id = await recordSwap(userId, jobId, dayIndex, row.fromSlug ?? slug(row.from), row.toSlug ?? slug(row.to));
    if (!id) {
      // Roll back what was already written: the card is all or nothing.
      for (const done of ids) await deleteSwap(done);
      return null;
    }
    ids.push(id);
  }
  return ids;
}

/** Undo an applied swap: delete the recorded rows. */
export async function undoMoveSwaps(ids: readonly string[]): Promise<void> {
  for (const id of ids) await deleteSwap(id);
}

/** Save this week's moved day on the profile (RLS: the user's own row). */
export async function applyWeekPlan(userId: string, weekPlan: object): Promise<boolean> {
  return saveWeekPlan(userId, weekPlan);
}
