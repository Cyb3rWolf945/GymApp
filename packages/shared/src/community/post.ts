import { z } from 'zod';
import { classifyField, heuristicLabel, sanitizeText, type GuardrailEventData, type GuardrailLabel } from '../ai/guardrails.ts';
import type { CallFn } from '../ai/generate.ts';
import { AiCallError } from '../ai/openrouter.ts';

// Writing a Community post: the fields a person may send, and the checks their words pass before anything is saved.

export const POST_KINDS = ['record', 'first', 'comeback', 'milestone'] as const;
export const REACTION_KINDS = ['me_too', 'inspired', 'high_five'] as const;
export const FEED_TABS = ['like_you', 'everyone', 'comebacks', 'firsts'] as const;
export const POSTS_PER_DAY = 10;

/** Exactly these fields: anything else (a weight, a photo) is refused. */
export const PostSchema = z.strictObject({
  /** Set to edit an own post. */
  id: z.uuid().optional(),
  kind: z.enum(POST_KINDS),
  title: z.string().trim().min(1).max(80),
  detail: z.string().trim().max(160).default(''),
  text: z.string().trim().max(280).default(''),
});
export type PostInput = z.infer<typeof PostSchema>;

export type PostCheck = { ok: true; title: string; detail: string; text: string } | { ok: false; event: GuardrailEventData };

/**
 * The person's words through the guardrail: cheap rules first, then the light model. Public text has no "drop and carry on":
 * anything that is not plainly fine (an injection, off topic, health information, or unclassified) blocks the whole post.
 */
export async function checkPost(call: CallFn, post: PostInput, ids: { userId: string; jobId: string }): Promise<PostCheck> {
  const clean = { title: sanitizeText(post.title), detail: sanitizeText(post.detail), text: sanitizeText(post.text) };
  const raw = [post.title, post.detail, post.text].filter(Boolean).join('\n');
  let label: GuardrailLabel = heuristicLabel(raw).label;
  const block = (rule: string): PostCheck => ({ ok: false, event: { field: 'notes', rule, action: rule === 'unclassified' ? 'blocked_unclassified' : 'blocked', inputText: raw } });
  if (label === 'ok') {
    try {
      label = await classifyField(call, [clean.title, clean.detail, clean.text].filter(Boolean).join(' · '), ids);
    } catch (e) {
      if (!(e instanceof AiCallError)) throw e;
      return block('unclassified');
    }
  }
  if (label !== 'ok') return block(label);
  if (!clean.title) return block('off_topic');
  return { ok: true, ...clean };
}
