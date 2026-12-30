import type { SetRecord } from '../progress/lifts.ts';
import { dateKey } from '../plan/today.ts';
import { epley } from '../workout/e1rm.ts';
import type { PostInput } from './post.ts';

// Today's wins a person can share, worked out from their own sets and workouts, and small facts the feed cards need.

export type Win = Pick<PostInput, 'kind' | 'title' | 'detail'>;

export interface WinLines {
  record: (name: string, kg: number, reps: number) => string;
  recordDetail: (previousKg: number) => string;
  first: (name: string) => string;
  firstDetail: (kg: number, reps: number) => string;
  comeback: (weeks: number) => string;
  comebackDetail: string;
  milestone: (workouts: number) => string;
  milestoneDetail: string;
  done: string;
  doneDetail: (sets: number) => string;
}

export const MILESTONES = [1, 10, 25, 50, 100, 200, 365] as const;
/** A break this long (days) makes the next workout a comeback. */
export const COMEBACK_DAYS = 14;
const DAY = 86_400_000;

/** What happened today that is worth sharing, the biggest first. Empty when nothing was trained today. */
export function winsOf(sets: readonly SetRecord[], finishedAt: readonly string[], now: Date, say: WinLines): Win[] {
  const today = dateKey(now);
  const onToday = (iso: string) => dateKey(new Date(iso)) === today;
  const todays = sets.filter((s) => onToday(s.loggedAt));
  if (todays.length === 0) return [];
  const wins: Win[] = [];
  const firsts: Win[] = [];
  for (const slug of new Set(todays.map((s) => s.slug))) {
    const best = (list: readonly SetRecord[]) => list.reduce<SetRecord | null>((top, s) => (s.slug === slug && epley(s.weightKg, s.reps) > (top ? epley(top.weightKg, top.reps) : 0) ? s : top), null);
    const mine = best(todays);
    if (!mine) continue;
    const before = sets.filter((s) => !onToday(s.loggedAt));
    const old = best(before);
    if (old && epley(mine.weightKg, mine.reps) > epley(old.weightKg, old.reps) + 1e-9) {
      wins.push({ kind: 'record', title: say.record(mine.name, mine.weightKg, mine.reps), detail: say.recordDetail(old.weightKg) });
    } else if (!before.some((s) => s.slug === slug)) {
      firsts.push({ kind: 'first', title: say.first(mine.name), detail: say.firstDetail(mine.weightKg, mine.reps) });
    }
  }
  const earlier = finishedAt.filter((f) => !onToday(f)).map((f) => Date.parse(f));
  if (earlier.length > 0) {
    const gap = Math.floor((now.getTime() - Math.max(...earlier)) / DAY);
    if (gap >= COMEBACK_DAYS) wins.push({ kind: 'comeback', title: say.comeback(Math.floor(gap / 7)), detail: say.comebackDetail });
  }
  const workouts = new Set([...finishedAt.map((f) => dateKey(new Date(f))), today]).size;
  if ((MILESTONES as readonly number[]).includes(workouts)) wins.push({ kind: 'milestone', title: say.milestone(workouts), detail: say.milestoneDetail });
  return [...wins, ...firsts.slice(0, 2), { kind: 'milestone', title: say.done, detail: say.doneDetail(todays.length) }];
}

export type Ago = { unit: 'now' | 'minutes' | 'hours' | 'days'; n: number };

export function timeAgo(iso: string, now: Date): Ago {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return { unit: 'now', n: 0 };
  if (minutes < 60) return { unit: 'minutes', n: minutes };
  if (minutes < 1440) return { unit: 'hours', n: Math.floor(minutes / 60) };
  return { unit: 'days', n: Math.floor(minutes / 1440) };
}

/** The same avatar colour for the same name. */
export const avatarIndex = (name: string, colours: number): number => [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % colours;
