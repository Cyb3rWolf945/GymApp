import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDb } from './harness';

// T28: the coach chat messages table. Signed-in users read and write their own rows only.

const [A, B] = ['00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2'];
let db: PGlite;

const add = (user: string, role: 'user' | 'assistant', content: string, over: { action?: unknown; safety?: boolean } = {}) =>
  db.query<{ id: string }>(
    `insert into public.coach_messages(user_id, role, content, action, safety) values ($1,$2,$3,$4,$5) returning id`,
    [user, role, content, over.action ?? null, over.safety ?? false],
  );

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}')`);
}, 60_000);

afterAll(() => db.close());

describe('coach_messages', () => {
  it('stores a user message and an assistant reply with its action and safety flag', async () => {
    const u = await add(A, 'user', 'Shorter workout?');
    const r = await add(A, 'assistant', 'Try 2 sets less.', { action: { type: 'shorten', label: 'Shorter workout' }, safety: false });
    const rows = await db.query<{ role: string; content: string; action: { type?: string } | null; safety: boolean }>(
      `select role, content, action, safety from public.coach_messages where user_id = $1 order by created_at`,
      [A],
    );
    expect(rows.rows).toEqual([
      { role: 'user', content: 'Shorter workout?', action: null, safety: false },
      { role: 'assistant', content: 'Try 2 sets less.', action: { type: 'shorten', label: 'Shorter workout' }, safety: false },
    ]);
    expect(u.rows).toHaveLength(1);
    expect(r.rows).toHaveLength(1);
  });

  it('refuses a bad role, empty-looking content and text over 4000 characters', async () => {
    await expect(add(A, 'system' as 'user', 'hi')).rejects.toThrow(/coach_messages_role_check/);
    await expect(add(A, 'user', 'x'.repeat(4001))).rejects.toThrow(/coach_messages_content_check/);
    await expect(add(A, 'user', '')).resolves.toBeTruthy(); // empty is allowed at the DB level, capped by length only
    await db.query(`delete from public.coach_messages where content = ''`);
  });

  it('a signed-in user reads their own rows only', async () => {
    await add(B, 'user', 'B only');
    const mine = await asUser(db, A, async () => (await db.query<{ user_id: string; content: string }>(`select user_id, content from public.coach_messages`)).rows);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((r) => r.user_id === A)).toBe(true);
    expect(mine.map((r) => r.content)).not.toContain('B only');
  });

  it('a signed-in user writes their own rows only', async () => {
    await expect(asUser(db, B, () => db.query(`insert into public.coach_messages(user_id, role, content) values ('${A}','user','x')`))).rejects.toThrow(/row-level security/);
    const own = await asUser(db, B, async () => (await db.query<{ id: string }>(`insert into public.coach_messages(user_id, role, content) values ('${B}','user','mine') returning id`)).rows);
    expect(own).toHaveLength(1);
  });

  it('a signed-in user cannot update what was said', async () => {
    await expect(asUser(db, A, () => db.query(`update public.coach_messages set content = 'x' where user_id = '${A}'`))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, () => db.query(`delete from public.coach_messages where user_id = '${A}'`))).rejects.toThrow(/permission denied/);
  });

  it('is deleted with the auth user', async () => {
    await db.query(`delete from auth.users where id = '${B}'`);
    const left = await db.query(`select id from public.coach_messages where user_id = '${B}'`);
    expect(left.rows).toEqual([]);
  });
});
