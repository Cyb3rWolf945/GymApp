import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDb } from './harness';

const A = '00000000-0000-0000-0000-0000000000e1';
const B = '00000000-0000-0000-0000-0000000000e2';
const id = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
let db: PGlite;
const states = async () => Object.fromEntries((await db.query<{ id: string; adapt_state: string | null }>(`select id, adapt_state from public.generation_jobs order by id`)).rows.map((r) => [r.id, r.adapt_state]));
const revert = (user: string, ids: string[]) => asUser(db, user, async () => (await db.query<{ n: number }>(`select public.revert_plan_update('{${ids.join(',')}}'::uuid[]) as n`)).rows[0].n);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}')`);
  await db.exec(`insert into public.generation_jobs(id, user_id, kind, status, source, created_at) values
    ('${id(1)}','${A}','workout_plan','done','user','2026-11-01T10:00:00Z'),
    ('${id(2)}','${A}','nutrition_plan','done','user','2026-11-01T10:00:00Z'),
    ('${id(3)}','${A}','workout_plan','done','user','2026-12-01T10:00:00Z'),
    ('${id(4)}','${A}','nutrition_plan','done','user','2026-12-01T10:00:00Z'),
    ('${id(5)}','${B}','workout_plan','done','user','2026-12-01T10:00:00Z'),
    ('${id(6)}','${B}','workout_plan','done','user','2026-12-02T10:00:00Z'),
    ('${id(7)}','${A}','workout_plan','queued','user','2026-12-02T10:00:00Z')`);
}, 60_000);
afterAll(() => db.close());

describe('go back after "Update my plan"', () => {
  it('marks the new jobs reverted when an older plan of the same kind exists, and only mine', async () => {
    // A's two new jobs go back; B's job id is not A's to touch.
    expect(await revert(A, [id(3), id(4), id(6)])).toBe(2);
    const s = await states();
    expect(s[id(3)]).toBe('reverted');
    expect(s[id(4)]).toBe('reverted');
    expect(s[id(1)]).toBeNull();
    expect(s[id(6)]).toBeNull(); // someone else's job
  });
  it('does nothing twice, and never reverts the only plan or a job that has not finished', async () => {
    expect(await revert(A, [id(3), id(4)])).toBe(0); // already reverted
    expect(await revert(A, [id(1), id(2)])).toBe(0); // the oldest plans: nothing to go back to
    expect(await revert(A, [id(7)])).toBe(0); // still queued
    expect(await revert(B, [id(5)])).toBe(0); // B's first plan
  });
  it('B can revert B\'s own newer plan', async () => {
    expect(await revert(B, [id(6)])).toBe(1);
    expect((await states())[id(6)]).toBe('reverted');
  });
  it('is not callable anonymously', async () => {
    await expect(db.query(`set role anon; select public.revert_plan_update('{}'::uuid[])`)).rejects.toThrow();
    await db.exec('reset role');
  });
});
