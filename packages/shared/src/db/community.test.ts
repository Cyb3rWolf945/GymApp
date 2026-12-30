import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDb } from './harness';

const [A, B, C] = ['00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c3'];
let db: PGlite;

/** A post written the way the function writes it (service role). */
const post = async (user: string, over: { kind?: string; title?: string; detail?: string; text?: string; at?: string } = {}) => {
  const { kind = 'record', title = 'Bench 45 kg', detail = '', text = '', at = '2026-12-01T10:00:00Z' } = over;
  const r = await db.query<{ id: string }>(`insert into public.community_posts(user_id, kind, title, detail, "text", created_at) values ($1,$2,$3,$4,$5,$6) returning id`, [user, kind, title, detail, text, at]);
  return r.rows[0]!.id;
};
type Row = { id: string; author: string; mine: boolean; goal: string; place: string; coach_kind: string; me_too: number; inspired: number; my_reactions: string[] };
const feed = (user: string, tab = 'everyone', extra = '') => asUser(db, user, async () => (await db.query<Row>(`select * from public.community_feed('${tab}'${extra})`)).rows);
const ids = (rows: Row[]) => rows.map((r) => r.id);
let a1: string, b1: string, c1: string;

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}'), ('${C}')`);
  const profile = (user: string, name: string, goal: string, equipment: string, style: string) =>
    db.exec(`update public.profiles set display_name = '${name}', coach_style = '${style}', onboarding = '{"goalType":"${goal}","equipment":${equipment}}' where user_id = '${user}'`);
  await profile(A, 'Maya Silva', 'bulk', '["full_gym"]', 'hype');
  await profile(B, 'Leo', 'bulk', '["full_gym"]', 'calm');
  await profile(C, '', 'cut', '["dumbbells","bands"]', 'friendly');
  a1 = await post(A, { at: '2026-12-01T10:00:00Z' });
  b1 = await post(B, { kind: 'first', title: 'First pull-up', at: '2026-12-02T10:00:00Z' });
  c1 = await post(C, { kind: 'comeback', title: 'Back after 3 weeks', at: '2026-12-03T10:00:00Z' });
}, 60_000);
afterAll(() => db.close());

describe('community posts', () => {
  it('take goal, place and coach from the author\'s profile, and only the first name', async () => {
    const rows = await feed(B);
    expect(ids(rows)).toEqual([c1, b1, a1]);
    expect(rows[2]).toMatchObject({ author: 'Maya', goal: 'bulk', place: 'gym', coach_kind: 'blaze', mine: false });
    expect(rows[0]).toMatchObject({ author: 'Someone', place: 'home', coach_kind: 'kett' });
    expect(rows[1].mine).toBe(true);
  });
  it('reject body measurements and health words, and keep lifting numbers', async () => {
    for (const text of ['My body weight is 80', 'Lost 5 kg this month', 'BMI down to 24', 'Waist 80 cm', 'I weigh 70 now']) {
      await expect(post(A, { text }), text).rejects.toThrow(/community_posts_no_health_fields/);
    }
    await expect(post(A, { title: 'Body fat 12%' })).rejects.toThrow();
    await db.query('delete from public.community_posts where id = $1', [await post(A, { text: 'Added 5 kg to my squat: 100 kg for 3.' })]);
  });
  it('cannot be written by a signed-in user directly, so text always passes the function', async () => {
    await expect(asUser(db, A, () => db.query(`insert into public.community_posts(user_id, kind, title) values ('${A}','record','x')`))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, () => db.query(`update public.community_posts set title = 'x' where id = '${a1}'`))).rejects.toThrow(/permission denied/);
  });
  it('are deleted by their author only', async () => {
    await asUser(db, B, () => db.query(`delete from public.community_posts where id = '${a1}'`));
    expect(ids(await feed(B))).toContain(a1);
    const own = await post(B, { title: 'Gone soon' });
    await asUser(db, B, () => db.query(`delete from public.community_posts where id = '${own}'`));
    expect(ids(await feed(B))).not.toContain(own);
  });
});

describe('community feed', () => {
  it('filters by tab', async () => {
    expect(ids(await feed(A, 'like_you'))).toEqual([b1, a1]);
    expect(ids(await feed(C, 'like_you'))).toEqual([c1]);
    expect(ids(await feed(A, 'comebacks'))).toEqual([c1]);
    expect(ids(await feed(A, 'firsts'))).toEqual([b1]);
    expect(await feed(A, 'nonsense')).toEqual([]);
  });
  it('pages newest first', async () => {
    const first = await feed(A, 'everyone', ', 2');
    expect(ids(first)).toEqual([c1, b1]);
    expect(ids(await feed(A, 'everyone', `, 2, '2026-12-02T10:00:00Z', '${b1}'`))).toEqual([a1]);
  });
  it('is closed to someone signed out', async () => {
    await db.exec('set role anon');
    await expect(db.query(`select * from public.community_feed('everyone')`)).rejects.toThrow(/permission denied/);
    await expect(db.query(`select * from public.community_posts`)).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });
});

describe('reactions', () => {
  const react = (user: string, id: string, kind: string, as = user) => asUser(db, user, () => db.query(`insert into public.community_reactions(post_id, user_id, kind) values ('${id}','${as}','${kind}')`));
  it('count once per person and kind, and a person manages only their own', async () => {
    await react(B, a1, 'me_too');
    await react(C, a1, 'me_too');
    await react(C, a1, 'inspired');
    await expect(react(C, a1, 'me_too')).rejects.toThrow(/duplicate key/);
    await expect(react(C, a1, 'high_five', B)).rejects.toThrow(/row-level security/);
    await expect(react(C, a1, 'love')).rejects.toThrow();
    await asUser(db, C, () => db.query(`delete from public.community_reactions where user_id = '${B}'`));
    const row = (await feed(C)).find((r) => r.id === a1)!;
    expect(row).toMatchObject({ me_too: 2, inspired: 1, my_reactions: ['inspired', 'me_too'] });
    const seen = await asUser(db, B, async () => (await db.query<{ user_id: string }>('select user_id from public.community_reactions')).rows);
    expect(seen.every((r) => r.user_id === B)).toBe(true);
  });
});

describe('report and hide', () => {
  it('hides the post for the reporter only, and lists it for the admin', async () => {
    await asUser(db, B, () => db.query(`insert into public.community_reports(post_id) values ('${c1}')`));
    expect(ids(await feed(B))).not.toContain(c1);
    expect(ids(await feed(A))).toContain(c1);
    const direct = await asUser(db, B, async () => (await db.query<{ id: string }>('select id from public.community_posts')).rows);
    expect(direct.map((r) => r.id)).not.toContain(c1);
    const flagged = (await db.query<{ id: string; reports: number }>('select id, reports from public.community_flagged')).rows;
    expect(flagged).toEqual([{ id: c1, reports: 1 }]);
    await expect(asUser(db, B, () => db.query('select * from public.community_flagged'))).rejects.toThrow(/permission denied/);
  });
  it('cannot be used on an own post', async () => {
    await expect(asUser(db, C, () => db.query(`insert into public.community_reports(post_id) values ('${c1}')`))).rejects.toThrow(/row-level security/);
  });
  it('a post the admin hides is gone for everyone but its author', async () => {
    await db.query('update public.community_posts set hidden = true where id = $1', [b1]);
    expect(ids(await feed(A))).not.toContain(b1);
    expect(ids(await feed(B))).toContain(b1);
  });
});

describe('text checks', () => {
  const take = async (user: string, max: number) => (await db.query<{ ok: boolean }>(`select public.community_take_check('${user}', ${max}) as ok`)).rows[0]!.ok;
  it('stop at the daily limit, per person, and old ones no longer count', async () => {
    expect([await take(A, 2), await take(A, 2), await take(A, 2)]).toEqual([true, true, false]);
    expect(await take(B, 2)).toBe(true);
    await db.exec(`update public.community_checks set at = now() - interval '25 hours' where user_id = '${A}'`);
    expect(await take(A, 2)).toBe(true);
  });
  it('are out of reach of a signed-in user', async () => {
    await expect(asUser(db, A, () => db.query('delete from public.community_checks'))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, () => db.query(`select public.community_take_check('${A}', 100)`))).rejects.toThrow(/permission denied/);
  });
});
