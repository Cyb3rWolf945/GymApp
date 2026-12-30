import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDb } from './harness';

const [A, B] = ['00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2'];
let db: PGlite;

/** A row written the way the Edge Function writes it (service role). */
const add = async (user: string, over: { kind?: string; title?: string; detail?: string; at?: string } = {}) => {
  const { kind = 'workout', title = 'Time to train', detail = "Leg day, Ana. 45 min and you're done.", at = '2026-12-01T10:00:00Z' } = over;
  const r = await db.query<{ id: string }>(
    `insert into public.notifications(user_id, kind, title, detail, action_label, action_route, created_at) values ($1,$2,$3,$4,'Start','/(app)/workout',$5) returning id`,
    [user, kind, title, detail, at],
  );
  return r.rows[0]!.id;
};
let own: string, other: string;

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}')`);
  await db.exec(`insert into public.profiles(user_id) values ('${A}'), ('${B}') on conflict do nothing`);
  own = await add(A, { at: '2026-12-01T10:00:00Z' });
  other = await add(B, { kind: 'record', title: 'New best', at: '2026-12-02T10:00:00Z' });
}, 60_000);
afterAll(() => db.close());

describe('notifications inbox', () => {
  it('shows a person their own rows only, newest first', async () => {
    const rows = await asUser(db, A, async () => (await db.query<{ id: string; user_id: string }>('select id, user_id from public.notifications order by created_at desc')).rows);
    expect(rows).toEqual([{ id: own, user_id: A }]);
    const b = await asUser(db, B, async () => (await db.query<{ id: string }>('select id from public.notifications')).rows);
    expect(b.map((r) => r.id)).toEqual([other]);
  });

  it('lets a person mark their own row read, and nobody else\'s', async () => {
    const upd = await asUser(db, A, () => db.query(`update public.notifications set read_at = now() where id = '${own}'`));
    expect(upd.affectedRows).toBe(1);
    const read = (await db.query<{ read_at: string | null }>(`select read_at from public.notifications where id = '${own}'`)).rows[0]!.read_at;
    expect(read).not.toBeNull();
    const foreign = await asUser(db, B, () => db.query(`update public.notifications set read_at = now() where id = '${own}'`));
    expect(foreign.affectedRows).toBe(0);
  });

  it('cannot be written or deleted by a signed-in user: the server owns the rows', async () => {
    await expect(asUser(db, A, () => db.query(`insert into public.notifications(user_id, kind, title) values ('${A}','workout','x')`))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, () => db.query(`delete from public.notifications where id = '${own}'`))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, () => db.query(`update public.notifications set user_id = '${B}' where id = '${own}'`))).rejects.toThrow(/row-level security/);
  });

  it('rejects an unknown kind and an anonymous caller', async () => {
    await expect(db.query(`insert into public.notifications(user_id, kind, title) values ('${A}','nonsense','x')`)).rejects.toThrow(/check/);
    await db.exec('set role anon');
    await expect(db.query('select * from public.notifications')).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });
});

describe('quiet hours on push tokens', () => {
  const token = (user: string, n: number, tz: string, hour: number, extra = '') =>
    db.exec(`insert into public.push_tokens(user_id, token, platform, tz, remind_hour${extra ? ', ' + extra.split('=')[0] : ''}) values ('${user}', 'ExponentPushToken[quiet${n}xxxx]', 'ios', '${tz}', ${hour}${extra ? ', ' + extra.split('=')[1] : ''})`);

  it('defaults to 22:00 to 07:00 and keeps them within the day', async () => {
    await token(A, 1, 'UTC', 17);
    const r = await db.query<{ quiet_start: number; quiet_end: number }>('select quiet_start, quiet_end from public.push_tokens where user_id = $1', [A]);
    expect(r.rows).toEqual([{ quiet_start: 22, quiet_end: 7 }]);
    await expect(db.query(`update public.push_tokens set quiet_start = 24 where user_id = $1`, [A])).rejects.toThrow(/check/);
  });

  it('leaves out candidates in quiet hours, and keeps the ones outside', async () => {
    // 23:00 UTC is inside the default window; 17:00 UTC is not.
    const at = async (iso: string) => (await db.query<{ token: string; quiet_start: number; quiet_end: number }>('select token, quiet_start, quiet_end from public.reminder_candidates($1::timestamptz)', [iso])).rows;
    expect((await at('2026-12-01T23:00:00Z')).map((r) => r.token)).toEqual([]);
    const day = await at('2026-12-01T17:00:00Z');
    expect(day).toEqual([{ token: 'ExponentPushToken[quiet1xxxx]', quiet_start: 22, quiet_end: 7 }]);
  });

  it('stops at 3 pushes per local day', async () => {
    const count = async () => (await db.query('select 1 from public.reminder_candidates($1::timestamptz)', ['2026-12-01T17:00:00Z'])).rows.length;
    expect(await count()).toBe(1);
    await add(A, { at: '2026-12-01T09:00:00Z' });
    await add(A, { at: '2026-12-01T12:00:00Z' });
    expect(await count()).toBe(0); // 3 notifications on 2026-12-01 (UTC): the reminder waits
  });
});
