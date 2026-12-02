// The post-workout card people can share as an image: what goes on it, decided here so it can be tested. The drawing is in the app.

export interface ShareCardInput {
  /** "Upper body" (the day name), or null. */
  title: string | null;
  /** Whole workout stats. */
  sets: number;
  minutes: number;
  volumeKg: number;
  /** New personal records, any order. */
  prs: readonly { name: string; e1rm: number; previous: number }[];
  /** The day, already written out ("Tue 2 Dec"), or null. */
  dateText?: string | null;
  /** Kg lifted per exercise (warm-ups left out), any order. */
  exercises?: readonly { name: string; volumeKg: number }[];
}

export interface ShareCard {
  title: string;
  /** Label/value pairs shown as big numbers. */
  stats: { label: string; value: string }[];
  /** At most 3, the biggest gains first. */
  records: { name: string; e1rm: number; gain: number }[];
  /** The day, or null. */
  date: string | null;
  /** At most 3, the most kg first. */
  topExercises: { name: string; volume: string }[];
  /** The record sticker shows when there is at least one new record. */
  recordBadge: boolean;
}

/** Largest number of records on the card. */
export const MAX_CARD_RECORDS = 3;
/** Largest number of exercises on the card. */
export const MAX_CARD_EXERCISES = 3;
const MAX_NAME = 34;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const whole = (n: number) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

/** The kg lifted, grouped: 12840 -> "12,840". */
export const groupThousands = (n: number): string => whole(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Decides what the card shows. Labels come from the caller (the copy file). */
export function buildShareCard(input: ShareCardInput, labels: { sets: string; minutes: string; volume: string; fallbackTitle: string }): ShareCard {
  const records = [...input.prs]
    .map((p) => ({ name: clip(p.name, MAX_NAME), e1rm: Math.round(p.e1rm * 10) / 10, gain: Math.round((p.e1rm - p.previous) * 10) / 10 }))
    .filter((p) => p.e1rm > 0)
    .sort((a, b) => b.gain - a.gain || a.name.localeCompare(b.name))
    .slice(0, MAX_CARD_RECORDS);
  const topExercises = [...(input.exercises ?? [])]
    .filter((e) => whole(e.volumeKg) > 0)
    .sort((a, b) => b.volumeKg - a.volumeKg || a.name.localeCompare(b.name))
    .slice(0, MAX_CARD_EXERCISES)
    .map((e) => ({ name: clip(e.name, MAX_NAME), volume: groupThousands(e.volumeKg) }));
  return {
    date: input.dateText?.trim() || null,
    topExercises,
    recordBadge: records.length > 0,
    title: clip(input.title?.trim() || labels.fallbackTitle, MAX_NAME + 6),
    stats: [
      { label: labels.sets, value: String(whole(input.sets)) },
      { label: labels.minutes, value: String(whole(input.minutes)) },
      { label: labels.volume, value: groupThousands(input.volumeKg) },
    ],
    records,
  };
}

/** The same card as plain text, for sharing where an image cannot be (phones without a capture module, apps that only take text). */
/** Kg lifted per exercise, in order of first appearance: the input for `topExercises`. Warm-ups don't count. */
export function volumeByExercise(sets: readonly { slug: string; weightKg: number; reps: number; warmup?: boolean }[], nameOf: (slug: string) => string): { name: string; volumeKg: number }[] {
  const by = new Map<string, number>();
  for (const s of sets) if (!s.warmup) by.set(s.slug, (by.get(s.slug) ?? 0) + s.weightKg * s.reps);
  return [...by].map(([slug, volumeKg]) => ({ name: nameOf(slug), volumeKg }));
}

export function shareCardText(card: ShareCard, recordLine: (name: string, e1rm: number) => string, footer: string): string {
  const stats = card.stats.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(' · ');
  return [card.title, stats, ...card.records.map((r) => recordLine(r.name, r.e1rm)), footer].join('\n');
}
