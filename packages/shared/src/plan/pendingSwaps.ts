import type { NutritionPlan } from '../ai/schemas.ts';
import { type MealSwapRow, applyMealSwaps } from './meals.ts';

// A meal swap chosen with no connection waits on the device and is sent later. Until then it is laid over the plan like any other swap.

export interface PendingMealSwap {
  /** Client-generated row id: the same id is sent later, so Undo and a retry find the same row. */
  id: string;
  userId: string;
  jobId: string;
  dayIndex: number;
  mealIndex: number;
  fromSlug: string;
  toSlug: string;
  portions: number | null;
  createdAt: string;
}

/** Whether a failed write is "no connection or server down" (worth queueing) and not a refusal (a rule said no). */
export function isNetworkFailure(
  error: { message?: string; status?: number } | null | undefined,
): boolean {
  if (!error) return false;
  const status = error.status ?? 0;
  if (status >= 500) return true;
  if (status === 0)
    return (
      /fetch|network|load failed|offline|timeout/i.test(error.message ?? '') ||
      error.message === undefined
    );
  return false;
}

/** Add a swap, or replace the one with the same id. */
export const queuePending = (
  list: readonly PendingMealSwap[],
  item: PendingMealSwap,
): PendingMealSwap[] => [...list.filter((p) => p.id !== item.id), item];

/** Drop a swap by id (it was sent, or the person undid it). `removed` says whether it was in the list. */
export function dropPending(
  list: readonly PendingMealSwap[],
  id: string,
): { list: PendingMealSwap[]; removed: boolean } {
  const next = list.filter((p) => p.id !== id);
  return { list: next, removed: next.length !== list.length };
}

export const pendingRow = (p: PendingMealSwap): MealSwapRow => ({
  id: p.id,
  day_index: p.dayIndex,
  meal_index: p.mealIndex,
  from_slug: p.fromSlug,
  to_slug: p.toSlug,
  portions: p.portions,
  created_at: p.createdAt,
});

/** The plan with this job's waiting swaps on top. A swap that the server already has changes nothing (it applies only while the slot holds `from`). */
export function overlayPending(
  plan: NutritionPlan,
  pending: readonly PendingMealSwap[],
  jobId: string,
): NutritionPlan {
  const mine = pending.filter((p) => p.jobId === jobId);
  return mine.length === 0 ? plan : applyMealSwaps(plan, mine.map(pendingRow));
}

/** The swaps of one person. Another person's swaps on the same device stay in the queue untouched: not shown, not sent, not dropped. */
export const pendingForUser = (list: readonly PendingMealSwap[], userId: string | undefined): PendingMealSwap[] => (userId ? list.filter((p) => p.userId === userId) : []);
