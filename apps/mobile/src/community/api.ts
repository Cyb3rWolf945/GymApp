import type { MascotKind } from '@gymapp/shared';
import { supabase } from '../supabase';
import {
  buildLatestWin,
  coachKindOf,
  type CommunityPost,
  type FeedTab,
  type LatestSetRow,
  type PostKind,
  type ReactionKind,
  type ShareWin,
} from './logic';

interface FeedRow {
  id: string;
  author: string;
  mine: boolean;
  kind: string;
  title: string;
  detail: string;
  text: string;
  goal: string | null;
  place: string | null;
  coach_kind: string | null;
  created_at: string;
  me_too: number;
  inspired: number;
  high_five: number;
  my_reactions: string[] | null;
}

const REACTION_SET = new Set<ReactionKind>(['me_too', 'inspired', 'high_five']);
const KIND_SET = new Set<PostKind>(['record', 'first', 'comeback', 'milestone']);

function mapRow(row: FeedRow): CommunityPost {
  const kind: PostKind = KIND_SET.has(row.kind as PostKind) ? (row.kind as PostKind) : 'record';
  const coachKind: MascotKind = coachKindOf(row.coach_kind);
  const myReactions = (row.my_reactions ?? []).filter((k): k is ReactionKind => REACTION_SET.has(k as ReactionKind));
  return {
    id: row.id,
    author: row.author,
    mine: row.mine,
    kind,
    title: row.title,
    detail: row.detail,
    text: row.text,
    goal: row.goal,
    place: row.place,
    coachKind,
    createdAt: row.created_at,
    counts: { me_too: row.me_too, inspired: row.inspired, high_five: row.high_five },
    myReactions,
  };
}

export async function fetchCommunityFeed(
  tab: FeedTab,
  limit = 20,
  before?: { createdAt: string; id: string },
): Promise<CommunityPost[]> {
  const { data, error } = await supabase.rpc('community_feed' as never, {
    p_tab: tab,
    p_limit: limit,
    p_before: before?.createdAt ?? null,
    p_before_id: before?.id ?? null,
  } as never);
  if (error) throw error;
  const rows = (data as unknown as FeedRow[] | null) ?? [];
  return rows.map(mapRow);
}

export async function setReaction(postId: string, kind: ReactionKind, on: boolean): Promise<void> {
  if (on) {
    const { error } = await supabase.from('community_reactions').insert({ post_id: postId, kind } as never);
    if (error && error.code !== '23505') throw error;
    return;
  }
  const { error } = await supabase.from('community_reactions').delete().eq('post_id', postId).eq('kind', kind);
  if (error) throw error;
}

export async function reportPost(postId: string): Promise<void> {
  const { error } = await supabase.from('community_reports').insert({ post_id: postId } as never);
  if (error && error.code !== '23505') throw error;
}

export interface CreatePostInput {
  kind: PostKind;
  title: string;
  detail: string;
  text: string;
}

export type CreatePostResult = { ok: true; id: string } | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

export async function createCommunityPost(input: CreatePostInput): Promise<CreatePostResult> {
  const { data, error } = await supabase.functions.invoke('community-post', { body: input });
  if (!error && isRecord(data) && typeof data.id === 'string') return { ok: true, id: data.id };
  if (error && isRecord(error)) {
    const ctx = (error as { context?: unknown }).context;
    if (isRecord(ctx) && typeof (ctx as { json?: unknown }).json === 'function') {
      try {
        const body: unknown = await (ctx as { json: () => Promise<unknown> }).json();
        if (isRecord(body) && typeof body.error === 'string' && body.error) return { ok: false, error: body.error };
      } catch {
        // fall through to the generic message
      }
    }
  }
  if (isRecord(data) && typeof data.error === 'string' && data.error) return { ok: false, error: data.error };
  return { ok: false, error: '' };
}

interface WorkoutSessionRow {
  id: string;
}

interface SetLogRow {
  weight_kg: number | null;
  reps: number | null;
  set_index: number;
  exercises: { name: string } | { name: string }[] | null;
}

function exerciseName(ex: SetLogRow['exercises']): string {
  if (Array.isArray(ex)) return ex[0]?.name ?? 'Workout';
  return ex?.name ?? 'Workout';
}

export async function fetchLatestWin(): Promise<ShareWin | null> {
  const { data: sessions, error: sErr } = await supabase
    .from('workout_sessions')
    .select('id')
    .not('finished_at', 'is', null)
    .order('finished_at', { ascending: false })
    .limit(1);
  if (sErr || !sessions || sessions.length === 0) return null;
  const sessionId = (sessions[0] as WorkoutSessionRow).id;
  const { data: sets, error: setErr } = await supabase
    .from('set_logs')
    .select('weight_kg,reps,set_index,exercises(name)')
    .eq('session_id', sessionId)
    .order('set_index', { ascending: true });
  if (setErr || !sets) return null;
  const rows: LatestSetRow[] = (sets as unknown as SetLogRow[]).map((row) => ({
    exerciseName: exerciseName(row.exercises),
    weightKg: row.weight_kg,
    reps: row.reps,
    setIndex: row.set_index,
  }));
  return buildLatestWin(rows);
}
