import type { MascotKind } from '@gymapp/shared';

export const FEED_TABS = ['like_you', 'everyone', 'comebacks', 'firsts'] as const;
export type FeedTab = (typeof FEED_TABS)[number];

export const POST_KINDS = ['record', 'first', 'comeback', 'milestone'] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const REACTION_KINDS = ['me_too', 'inspired', 'high_five'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

export const SHARE_LINE_MAX = 140;
export const SHARE_DETAIL_MAX = 160;
export const SHARE_TITLE_MAX = 80;

export const AVATAR_COLORS = ['violetDeep', 'coralStrong', 'skyStrong', 'tealDeep'] as const;
export type AvatarColorKey = (typeof AVATAR_COLORS)[number];

export interface ReactionCounts {
  me_too: number;
  inspired: number;
  high_five: number;
}

export interface CommunityPost {
  id: string;
  author: string;
  mine: boolean;
  kind: PostKind;
  title: string;
  detail: string;
  text: string;
  goal: string | null;
  place: string | null;
  daysPerWeek?: number | null;
  coachKind: MascotKind;
  createdAt: string;
  counts: ReactionCounts;
  myReactions: ReactionKind[];
}

export interface ShareWin {
  kind: PostKind;
  title: string;
  detail: string;
}

export interface HeroTokens {
  bg: string;
  text: string;
  kicker: string;
}

/** Picks a deep, fixed avatar colour from the user seed. Never a rank or score. */
export function avatarColor(seed: string): AvatarColorKey {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]!;
}

/** First letter of the name, upper-cased. */
export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  return trimmed.charAt(0).toUpperCase();
}

/** Human time ago. Short and calm: "2 h ago", "Yesterday", "3 d ago". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Math.max(0, now.getTime() - then);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} d ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks} w ago`;
}

export interface MetaLabels {
  place: (place: string | null) => string;
  daysPerWeek: (n: number) => string;
}

/** "<place> · <n> days a week · <time ago>", skipping the parts that are missing. */
export function formatPostMeta(
  post: Pick<CommunityPost, 'place' | 'daysPerWeek' | 'createdAt'>,
  labels: MetaLabels,
  now: Date = new Date(),
): string {
  const parts: string[] = [];
  const place = labels.place(post.place);
  if (place) parts.push(place);
  if (typeof post.daysPerWeek === 'number' && post.daysPerWeek > 0) {
    parts.push(labels.daysPerWeek(post.daysPerWeek));
  }
  const ago = timeAgo(post.createdAt, now);
  if (ago) parts.push(ago);
  return parts.join(' · ');
}

/** Optimistic reaction toggle: flips the person's own reaction and the visible count. */
export function toggleReaction(post: CommunityPost, kind: ReactionKind): CommunityPost {
  const active = post.myReactions.includes(kind);
  const nextMy = active ? post.myReactions.filter((k) => k !== kind) : [...post.myReactions, kind];
  const nextCount = Math.max(0, post.counts[kind] + (active ? -1 : 1));
  return {
    ...post,
    myReactions: nextMy,
    counts: { ...post.counts, [kind]: nextCount },
  };
}

/** Hero card colour keys for each kind, read from `useTheme().colors`. Saturated fills, like the mockup. */
export function heroTokensForKind(kind: PostKind): HeroTokens {
  switch (kind) {
    case 'record':
      return { bg: 'violet', text: 'onViolet', kicker: 'onViolet' };
    case 'first':
      return { bg: 'teal', text: 'onTeal', kicker: 'onTeal' };
    case 'comeback':
      return { bg: 'sun', text: 'onAccent', kicker: 'onAccent' };
    case 'milestone':
    default:
      return { bg: 'coral', text: 'onViolet', kicker: 'onViolet' };
  }
}

/** Cuts the optional line to the server limit. */
export function clampShareNote(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > SHARE_LINE_MAX ? trimmed.slice(0, SHARE_LINE_MAX) : trimmed;
}

/** Validates the share form. Returns an error key or `null` when ready. */
export function validateShare(title: string, detail: string, text: string): 'title' | 'detail' | 'text' | null {
  if (!title.trim() || title.trim().length > SHARE_TITLE_MAX) return 'title';
  if (detail.trim().length > SHARE_DETAIL_MAX) return 'detail';
  if (text.trim().length > SHARE_LINE_MAX) return 'text';
  return null;
}

/** Picks the top set from the newest workout's log rows, for the "Your win today" card. */
export interface LatestSetRow {
  exerciseName: string;
  weightKg: number | null;
  reps: number | null;
  setIndex: number;
}

export function buildLatestWin(rows: LatestSetRow[]): ShareWin | null {
  if (rows.length === 0) return null;
  const best = rows.reduce<LatestSetRow | null>((acc, row) => {
    const e1 = (row.weightKg ?? 0) * (row.reps ?? 0);
    if (!acc) return row;
    const e0 = (acc.weightKg ?? 0) * (acc.reps ?? 0);
    return e1 > e0 ? row : acc;
  }, null);
  if (!best || !best.weightKg || !best.reps) return null;
  const weight = Number.isInteger(best.weightKg) ? String(best.weightKg) : best.weightKg.toFixed(1);
  return {
    kind: 'record',
    title: `${best.exerciseName} ${weight} kg × ${best.reps}`,
    detail: '',
  };
}

/** Maps the SQL place ('gym' | 'basic' | 'home' | 'none') to a copy key. */
export function placeKey(place: string | null): 'gym' | 'basic' | 'home' | 'none' | null {
  if (place === 'gym' || place === 'basic' || place === 'home' || place === 'none') return place;
  return null;
}

/** Maps the SQL goal to the copy key of onboarding goals. */
export function goalKey(goal: string | null): 'cut' | 'bulk' | 'recomp' | null {
  if (goal === 'cut' || goal === 'bulk' || goal === 'recomp') return goal;
  return null;
}

/** Maps the SQL coach kind to a mascot kind. */
export function coachKindOf(value: string | null): MascotKind {
  if (value === 'kett' || value === 'drop' || value === 'blaze' || value === 'iron') return value;
  return 'kett';
}
