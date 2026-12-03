// Foods the user likes or wants to avoid, favourite meals, and "a meal I want": the rules, decided here so they can be tested.
// Preferences only rank and filter the options. Allergens and diet are checked on their own and never relaxed.

export const PREFERENCE_KINDS = ['like', 'avoid', 'favourite'] as const;
export type PreferenceKind = (typeof PREFERENCE_KINDS)[number];
export interface FoodPreference {
  id?: string;
  kind: PreferenceKind;
  name: string;
}

export const MAX_PREFERENCE_LENGTH = 40;
export const MAX_PREFERENCES_PER_KIND = 30;

/** Short plain text: no tags, one line, trimmed. Null when nothing is left or it is too long. */
export function cleanPreference(raw: string): string | null {
  const text = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length >= 1 && text.length <= MAX_PREFERENCE_LENGTH ? text : null;
}

export type AddCheck = 'ok' | 'empty' | 'duplicate' | 'full';

/** Whether `name` can be added to `kind`: not empty, not there yet (ignoring case), and room left. */
export function checkAddPreference(
  list: readonly FoodPreference[],
  kind: PreferenceKind,
  raw: string,
): AddCheck {
  const name = cleanPreference(raw);
  if (!name) return 'empty';
  const same = list.filter((p) => p.kind === kind);
  if (same.some((p) => p.name.toLowerCase() === name.toLowerCase())) return 'duplicate';
  return same.length >= MAX_PREFERENCES_PER_KIND ? 'full' : 'ok';
}

/** The names of one kind. */
export const namesOf = (list: readonly FoodPreference[], kind: PreferenceKind): string[] =>
  list.filter((p) => p.kind === kind).map((p) => p.name);

/** Ingredient names to suggest while typing: those that start with the text first, then those that contain it. */
export function suggestIngredients(query: string, names: readonly string[], limit = 5): string[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const starts = names.filter((n) => n.toLowerCase().startsWith(q));
  const has = names.filter((n) => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q));
  return [...new Set([...starts.sort(), ...has.sort()])].slice(0, limit);
}

const STOP = new Set([
  'a',
  'an',
  'the',
  'with',
  'and',
  'of',
  'some',
  'my',
  'for',
  'on',
  'in',
  'to',
  'i',
  'want',
  'meal',
  'please',
]);
/** The words of a text that carry meaning, singular and lower case ("wraps" and "wrap" match). */
export function terms(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length >= 2 && !STOP.has(w))
        .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)),
    ),
  ];
}

interface Searchable {
  name: string;
  ingredients?: readonly string[];
}
const haystack = (r: Searchable): string =>
  `${r.name} ${(r.ingredients ?? []).join(' ')}`.toLowerCase();

/** How well a recipe matches the words of a request: each word in the name counts 2, in an ingredient 1. 0 = no match. */
export function requestScore(r: Searchable, request: string): number {
  const name = r.name.toLowerCase();
  const rest = haystack(r);
  let score = 0;
  for (const t of terms(request)) {
    if (name.includes(t)) score += 2;
    else if (rest.includes(t)) score += 1;
  }
  return score;
}

/** How many of the liked foods and favourite meals a recipe contains (by name or ingredient). */
export function likeScore(r: Searchable, likes: readonly string[]): number {
  const text = haystack(r);
  return likes.filter((l) => terms(l).some((t) => text.includes(t))).length;
}

/** Whether a recipe contains a food to avoid. */
export const hitsAvoid = (r: Searchable, avoids: readonly string[]): boolean =>
  avoids.some((a) => terms(a).some((t) => haystack(r).includes(t)));

/** Fewest recipes that must stay in the library after dropping foods to avoid (a planner needs a few to choose from). */
export const MIN_LIBRARY_AFTER_AVOID = 12;

/**
 * The recipe library a plan is built from, shaped by the person's tastes: recipes with a food they avoid are dropped (unless that would
 * leave fewer than `MIN_LIBRARY_AFTER_AVOID`; then they stay and only the ranking changes), and recipes with liked foods and favourite
 * meals come first, the best match first. It only removes and reorders: allergens and diet were already applied when the library was
 * built, and nothing here adds a recipe back. The text never goes to a model, only which recipes are listed and in what order.
 */
export function applyFoodPreferences<T extends Searchable>(library: readonly T[], prefs: readonly FoodPreference[]): { library: T[]; avoided: number } {
  const avoids = namesOf(prefs, 'avoid');
  const likes = [...namesOf(prefs, 'like'), ...namesOf(prefs, 'favourite')];
  const kept = avoids.length > 0 ? library.filter((r) => !hitsAvoid(r, avoids)) : [...library];
  const base = kept.length >= MIN_LIBRARY_AFTER_AVOID || kept.length === library.length ? kept : [...library];
  const ordered = likes.length > 0 ? base.map((r, i) => ({ r, i, s: likeScore(r, likes) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.r) : base;
  return { library: ordered, avoided: library.length - base.length };
}
