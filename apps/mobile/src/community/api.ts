import { type FEED_TABS, type PostInput, type POST_KINDS, type REACTION_KINDS } from '@gymapp/shared';
import { en } from '../copy/en';
import { supabase } from '../supabase';

export type FeedTab = (typeof FEED_TABS)[number];
export type PostKind = (typeof POST_KINDS)[number];
export type Reaction = (typeof REACTION_KINDS)[number];

export interface FeedPost {
  id: string;
  author: string;
  mine: boolean;
  kind: PostKind;
  title: string;
  detail: string;
  text: string;
  goal: string | null;
  place: string | null;
  coach_kind: 'kett' | 'drop' | 'blaze' | 'iron' | null;
  created_at: string;
  me_too: number;
  inspired: number;
  high_five: number;
  my_reactions: Reaction[];
}

export const PAGE = 20;

export async function fetchFeed(tab: FeedTab, before?: { created_at: string; id: string }): Promise<FeedPost[]> {
  const { data, error } = await supabase.rpc('community_feed' as never, { p_tab: tab, p_limit: PAGE, p_before: before?.created_at ?? null, p_before_id: before?.id ?? null } as never);
  if (error) throw error;
  return (data ?? []) as unknown as FeedPost[];
}

export async function setReaction(userId: string, postId: string, kind: Reaction, on: boolean): Promise<boolean> {
  const { error } = on
    ? await supabase.from('community_reactions' as never).insert({ post_id: postId, user_id: userId, kind } as never)
    : await supabase.from('community_reactions' as never).delete().eq('post_id', postId).eq('user_id', userId).eq('kind', kind);
  return !error;
}

export async function reportPost(userId: string, postId: string): Promise<boolean> {
  const { error } = await supabase.from('community_reports' as never).insert({ post_id: postId, user_id: userId } as never);
  return !error;
}

export async function deletePost(postId: string): Promise<boolean> {
  const { error } = await supabase.from('community_posts' as never).delete().eq('id', postId);
  return !error;
}

/** Sends a post through `community-post`; the message of a refusal comes from the function. */
export async function publishPost(post: Omit<PostInput, 'id'>): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase.functions.invoke('community-post', { body: post });
  if (!error) return { ok: true };
  const ctx = (error as { context?: Response }).context;
  const message = ctx ? (((await ctx.json().catch(() => null)) as { error?: string } | null)?.error ?? null) : null;
  return { ok: false, message: message ?? en.community.share.error };
}
