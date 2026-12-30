import { z } from 'zod';
import { classifyField, heuristicLabel, sanitizeText, type GuardrailEventData, type GuardrailLabel } from '../ai/guardrails.ts';
import type { CallFn } from '../ai/generate.ts';
import { AiCallError } from '../ai/openrouter.ts';

// Writing a Community post: the fields a person may send, and the checks their words pass before anything is saved.

export const POST_KINDS = ['record', 'first', 'comeback', 'milestone'] as const;
export const REACTION_KINDS = ['me_too', 'inspired', 'high_five'] as const;
export const FEED_TABS = ['like_you', 'everyone', 'comebacks', 'firsts'] as const;
export const POSTS_PER_DAY = 10;
/** Posts, edits and refused texts together: each one may cost a model call. */
export const CHECKS_PER_DAY = 20;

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

export interface SubmitDeps {
  /** Whether the post exists and is the caller's own. */
  owns: (id: string) => Promise<boolean>;
  /** The caller's new posts of the last 24 hours. */
  postsToday: () => Promise<number>;
  /** Counts one check against the day's limit and says whether it may run. Counted whatever comes of it. */
  takeCheck: () => Promise<boolean>;
  check: (post: PostInput) => Promise<PostCheck>;
  logBlocked: (event: GuardrailEventData) => Promise<void>;
  /** Insert, or update the own post with `id`. `health` = the database's health-field check refused it. */
  save: (id: string | undefined, row: { kind: PostInput['kind']; title: string; detail: string; text: string }) => Promise<{ id: string } | 'health' | 'missing' | 'failed'>;
}

export type SubmitOutcome = { status: 200; id: string } | { status: 404 | 422 | 429 | 451 | 500; error: string };

const NOT_ACCEPTED = "We can't post that. Keep it about your workout, without health details.";

/** One post or edit, in order: everything that costs nothing first, so the model is only asked for a request that could be saved. */
export async function submitPost(post: PostInput, deps: SubmitDeps): Promise<SubmitOutcome> {
  const notYours = { status: 404, error: 'That post is not yours.' } as const;
  if (post.id) {
    if (!(await deps.owns(post.id))) return notYours;
  } else if ((await deps.postsToday()) >= POSTS_PER_DAY) {
    return { status: 429, error: 'That is a lot of wins for one day. Post the next one tomorrow.' };
  }
  if (!(await deps.takeCheck())) return { status: 429, error: 'That is enough tries for today. Try again tomorrow.' };
  const checked = await deps.check(post);
  if (!checked.ok) {
    await deps.logBlocked(checked.event);
    return { status: 451, error: NOT_ACCEPTED };
  }
  const saved = await deps.save(post.id, { kind: post.kind, title: checked.title, detail: checked.detail, text: checked.text });
  if (saved === 'health') return { status: 422, error: NOT_ACCEPTED };
  if (saved === 'missing') return notYours;
  if (saved === 'failed') return { status: 500, error: 'Could not post that. Try again.' };
  return { status: 200, id: saved.id };
}
