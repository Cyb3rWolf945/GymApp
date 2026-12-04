/** A finished workout, by its start and finish times. */
export interface SessionTimes {
  startedAt: string;
  finishedAt: string | null;
}

const MAX_MINUTES = 240; // a session left open overnight is not a 14-hour workout

/** How many workouts are done and their average length in whole minutes (null when none has a usable length). */
export function sessionStats(sessions: readonly SessionTimes[]): { count: number; avgMinutes: number | null } {
  const done = sessions.filter((s) => s.finishedAt);
  const lengths = done
    .map((s) => (new Date(s.finishedAt as string).getTime() - new Date(s.startedAt).getTime()) / 60_000)
    .filter((m) => Number.isFinite(m) && m > 0 && m <= MAX_MINUTES);
  return { count: done.length, avgMinutes: lengths.length ? Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length) : null };
}
