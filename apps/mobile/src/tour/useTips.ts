import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { type TipsSeen, type TourPage, parseTipsSeen, withSeen } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../supabase';

// The tours already seen (profiles.onboarding_tips_seen). The database is the truth, so a tour does not return on another device;
// a copy on this device (web: localStorage) is read first so a page that was seen does not flash its tour while the profile loads.
const listeners = new Set<(s: TipsSeen | null) => void>();
const memory = new Map<string, TipsSeen | null>();
const key = (userId: string) => `fuelift.tips.${userId}`;

function readCache(userId: string): TipsSeen | null {
  if (memory.has(userId)) return memory.get(userId) ?? null;
  if (Platform.OS !== 'web') return null;
  try {
    return parseTipsSeen(JSON.parse(window.localStorage.getItem(key(userId)) ?? 'null'));
  } catch {
    return null;
  }
}
function writeCache(userId: string, seen: TipsSeen | null) {
  memory.set(userId, seen);
  if (Platform.OS !== 'web' || !seen) return;
  try {
    window.localStorage.setItem(key(userId), JSON.stringify(seen));
  } catch {
    // Private windows can refuse storage: the database still has it.
  }
}

/** `seen` is null until the state is known; `markSeen` and `reset` save it and tell every tour on screen. */
export function useTips(): {
  seen: TipsSeen | null;
  markSeen: (page: TourPage) => Promise<void>;
  reset: () => Promise<boolean>;
} {
  const { user } = useAuth();
  const userId = user?.id;
  const [seen, setSeen] = useState<TipsSeen | null>(() => (userId ? readCache(userId) : null));

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const cached = readCache(userId);
    if (cached) setSeen(cached);
    void supabase
      .from('profiles')
      .select('onboarding_tips_seen')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const fromDb = parseTipsSeen(
          (data as { onboarding_tips_seen?: unknown } | null)?.onboarding_tips_seen,
        );
        // The database wins, but a page seen here a moment ago and not saved yet stays seen.
        const merged = fromDb ? { ...fromDb, ...(readCache(userId) ?? {}) } : readCache(userId);
        writeCache(userId, merged);
        setSeen(merged);
      });
    const on = (s: TipsSeen | null) => setSeen(s);
    listeners.add(on);
    return () => {
      active = false;
      listeners.delete(on);
    };
  }, [userId]);

  const save = useCallback(
    async (next: TipsSeen) => {
      if (!userId) return false;
      writeCache(userId, next);
      listeners.forEach((fn) => fn(next));
      const { error } = await supabase
        .from('profiles')
        .update({ onboarding_tips_seen: next } as never)
        .eq('user_id', userId);
      return !error;
    },
    [userId],
  );
  const markSeen = useCallback(
    async (page: TourPage) => void (await save(withSeen(readCache(userId ?? '') ?? seen, page))),
    [save, seen, userId],
  );
  const reset = useCallback(() => save({}), [save]);
  return { seen, markSeen, reset };
}
