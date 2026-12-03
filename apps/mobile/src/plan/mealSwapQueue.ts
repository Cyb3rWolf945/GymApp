import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type PendingMealSwap, dropPending, pendingForUser, queuePending } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../supabase';

// Meal swaps chosen with no connection wait here (on the device) and are sent when the connection is back. The plan screens lay them
// over the plan meanwhile (`overlayPending`), so the choice shows straight away.
const KEY = 'fuelift.mealSwaps.pending';
const FLUSH_EVERY_MS = 30_000;

let queue: PendingMealSwap[] = [];
let loaded: Promise<void> | null = null;
let flushing = false;
const listeners = new Set<(q: PendingMealSwap[]) => void>();

const emit = () => listeners.forEach((fn) => fn(queue));
const persist = async () => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(queue));
  } catch {
    // Storage can be blocked: the queue then lives in memory until the app closes.
  }
};
const load = (): Promise<void> => {
  loaded ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const stored = raw ? (JSON.parse(raw) as PendingMealSwap[]) : [];
      // What was queued before the load finished stays queued.
      queue = stored.reduce((acc, item) => queuePending(acc, item), queue);
    } catch {
      // An unreadable store is an empty one.
    }
    emit();
  })();
  return loaded;
};

/** Put a swap in the queue (and keep it on the device). */
export async function queueMealSwap(item: PendingMealSwap): Promise<void> {
  await load();
  queue = queuePending(queue, item);
  emit();
  await persist();
}

/** Undo for a swap that is still waiting: true when it was in the queue (nothing was ever sent). */
export async function cancelQueuedSwap(id: string): Promise<boolean> {
  await load();
  const { list, removed } = dropPending(queue, id);
  if (!removed) return false;
  queue = list;
  emit();
  await persist();
  return true;
}

/** Send the waiting swaps in order. Stops at the first one that cannot be sent (still offline) and keeps the rest. Returns how many went. */
export async function flushMealSwaps(userId: string): Promise<number> {
  await load();
  // Only this person's swaps go: another person's stay in the queue until they sign in.
  const mine = pendingForUser(queue, userId);
  if (flushing || mine.length === 0) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const p of mine) {
      const { error } = await supabase
        .from('meal_swaps')
        .insert({
          id: p.id,
          user_id: p.userId,
          job_id: p.jobId,
          day_index: p.dayIndex,
          meal_index: p.mealIndex,
          from_slug: p.fromSlug,
          to_slug: p.toSlug,
          ...(p.portions ? { portions: p.portions } : {}),
        } as never);
      const status = (error as { code?: string; status?: number } | null)?.code;
      // The same id twice means it already got there (a retry after a lost answer).
      if (error && status !== '23505') {
        const refused = (error as { status?: number }).status;
        if (refused !== undefined && refused >= 400 && refused < 500) {
          queue = dropPending(queue, p.id).list; // a rule said no: it will never work, do not keep retrying
          continue;
        }
        break;
      }
      queue = dropPending(queue, p.id).list;
      sent += 1;
    }
  } finally {
    flushing = false;
    emit();
    await persist();
  }
  return sent;
}

/** The signed-in person's waiting swaps, and the sending: on start, when the connection is back (web), and every 30 s. `onSent` runs after some went out. */
export function usePendingSwaps(onSent?: () => void): PendingMealSwap[] {
  const { user } = useAuth();
  const userId = user?.id;
  const [all, setAll] = useState<PendingMealSwap[]>(queue);
  useEffect(() => {
    listeners.add(setAll);
    void load().then(() => setAll(queue));
    const run = () => userId && void flushMealSwaps(userId).then((n) => n > 0 && onSent?.());
    run();
    const timer = setInterval(run, FLUSH_EVERY_MS);
    const online = Platform.OS === 'web' && typeof window !== 'undefined';
    if (online) window.addEventListener('online', run);
    return () => {
      listeners.delete(setAll);
      clearInterval(timer);
      if (online) window.removeEventListener('online', run);
    };
  }, [onSent, userId]);
  return useMemo(() => pendingForUser(all, userId), [all, userId]);
}
