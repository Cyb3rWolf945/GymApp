import { describe, expect, it } from 'vitest';
import { NutritionPlanSchema } from '../ai/schemas.ts';
import {
  type PendingMealSwap,
  dropPending,
  isNetworkFailure,
  overlayPending,
  pendingRow,
  queuePending,
} from './pendingSwaps.ts';

const p = (id: string, extra: Partial<PendingMealSwap> = {}): PendingMealSwap => ({
  id,
  userId: 'u',
  jobId: 'job',
  dayIndex: 0,
  mealIndex: 1,
  fromSlug: 'a',
  toSlug: 'b',
  portions: null,
  createdAt: '2026-12-03T10:00:00.000Z',
  ...extra,
});
const plan = NutritionPlanSchema.parse({
  days: [
    {
      dayType: 'training',
      meals: [
        { name: 'Breakfast', recipeSlug: 'x', portions: 1 },
        { name: 'Lunch', recipeSlug: 'a', portions: 1 },
      ],
      kcal: 1800,
      proteinG: 100,
      carbsG: 200,
      fatG: 50,
    },
  ],
  rationale: 'test',
});

describe('network failures', () => {
  it('queues no connection and server errors, not refusals', () => {
    expect(isNetworkFailure({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isNetworkFailure({ message: 'offline', status: 503 })).toBe(true);
    expect(
      isNetworkFailure({ message: 'new row violates row-level security policy', status: 403 }),
    ).toBe(false);
    expect(isNetworkFailure({ message: 'duplicate key', status: 409 })).toBe(false);
    expect(isNetworkFailure(null)).toBe(false);
  });
});

describe('the waiting swaps', () => {
  it('replaces a swap with the same id and drops by id', () => {
    const list = queuePending(queuePending([], p('1')), p('1', { toSlug: 'c' }));
    expect(list).toHaveLength(1);
    expect(list[0].toSlug).toBe('c');
    const dropped = dropPending(list, '1');
    expect(dropped.removed).toBe(true);
    expect(dropped.list).toEqual([]);
    expect(dropPending(list, 'nope').removed).toBe(false);
  });
  it("lays this job's swaps on the plan, with the portions, and leaves other jobs alone", () => {
    const out = overlayPending(
      plan,
      [
        p('1', { portions: 1.5 }),
        p('2', { jobId: 'other', dayIndex: 0, mealIndex: 0, fromSlug: 'x', toSlug: 'z' }),
      ],
      'job',
    );
    expect(out.days[0].meals[1]).toMatchObject({ recipeSlug: 'b', portions: 1.5 });
    expect(out.days[0].meals[0].recipeSlug).toBe('x');
    expect(overlayPending(plan, [], 'job')).toBe(plan);
  });
  it('applying one the server already has changes nothing more', () => {
    const once = overlayPending(plan, [p('1')], 'job');
    expect(overlayPending(once, [p('1')], 'job')).toEqual(once);
    expect(pendingRow(p('1')).to_slug).toBe('b');
  });
});
