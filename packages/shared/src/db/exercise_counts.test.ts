import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EXERCISE_COUNTS, exerciseCount } from '../catalog/exerciseCounts';
import { applySeed, createDb } from './harness';

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
  await applySeed(db);
}, 120_000);
afterAll(() => db.close());

describe('exercise counts built into the app', () => {
  it('match the seeded library', async () => {
    const rows = (await db.query<{ equipment: string; n: number }>(`select equipment, count(*)::int as n from public.exercises group by 1`)).rows;
    expect(Object.fromEntries(rows.map((r) => [r.equipment, r.n]))).toEqual(EXERCISE_COUNTS);
  });
  it('add up what the equipment unlocks', () => {
    expect(exerciseCount(['bodyweight'])).toBe(EXERCISE_COUNTS.bodyweight);
    expect(exerciseCount(['full_gym'])).toBe(150);
    expect(exerciseCount(['dumbbells'])).toBe(EXERCISE_COUNTS.bodyweight + EXERCISE_COUNTS.dumbbells);
  });
});
