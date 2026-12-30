import type { Page, Request, Route } from '@playwright/test';
import { buildCsvText, buildExport, buildExportZip, buildSummaryPdf } from '../../../packages/shared/src/legal/index';
import { INGREDIENT_FACTS, NUTRITION_PLAN, PLAN_PRICES, RECIPES, USER, WORKOUT_PLAN, exerciseRows, fakeSession, sessionHistory, setLogHistory, weightHistory } from './fixtures';

// A small in-memory stand-in for Supabase (auth, PostgREST tables, RPC and the Edge Functions the app calls).
// It answers by table and ignores row filters: there is one synthetic user. It records every write so tests can
// assert on what the app sent. Stripe Checkout itself is not exercised (see the funnel test).

import type { editableWorkout } from './fixtures';

export const API_URL = 'http://localhost:54321';

export interface Recorded {
  method: string;
  path: string;
  body: unknown;
}

/** The auth server's side of the story: accounts, and the emails it would have sent (a stand-in for Mailpit). */
export interface AuthState {
  /** Like the Supabase project setting "Confirm email". Off by default so the funnel flows straight through. */
  confirmEmails: boolean;
  accounts: Map<string, { password: string; confirmed: boolean }>;
  /** Sign-in methods of the signed-in user (what Settings → "Sign-in methods" lists). */
  identities: string[];
  mailbox: { to: string; kind: 'confirm' | 'reset' | 'code'; /** The `?code=` of the link, or the 6 digits. */ code: string }[];
}

/** The 6-digit code the fake "emails" for the sign-in code option. */
export const FAKE_EMAIL_CODE = '123456';

export interface Backend {
  auth: AuthState;
  /** Every non-GET request the app made. */
  writes: Recorded[];
  /** Calls to Edge Functions, by name. */
  functionCalls: string[];
  /** Table reads made by the app, by table (to check that polling stops). */
  reads: Record<string, number>;
  state: { entitled: boolean; /** The active tier when entitled: Pro unless a test asks for Elite (the coach chat, T28). */ tier: 'pro' | 'elite'; jobs: unknown[]; /** What the coach remembers (`memory_facts`): the chip row under the chat header. */ memoryFacts: { id: string; fact: string; obsolete?: boolean }[]; /** The chat's stored turns (`coach_messages`). */ coachMessages: Record<string, unknown>[]; /** The `coach-chat` replies, oldest first: each call takes the next one (the last repeats). Null = the default reply. */ coachReplies: { reply: string; action?: unknown; safety?: boolean; status?: number }[]; /** True: `coach-chat` fails like a dropped connection (offline, no response body). */ chatOffline: boolean; profile: Record<string, unknown> | null; checked: string[]; /** Weights, sets and workouts from the last weeks (Progress screen, store screenshots). Off by default. */ history: Date | null; /** Answers of `rpc` calls by function name (default: an empty list). */ rpc: Record<string, unknown>; /** One workout whose sets can be corrected and deleted (History). Writes to `set_logs` / `workout_sessions` change it. */ editable: ReturnType<typeof editableWorkout> | null; /** Writes to the tables fail (no connection); reads still work. */ offline: boolean; /** Weekly check-ins already sent (`weekly-checkin` adds one). */ checkins: { week_start: string }[]; /** Tables whose reads fail with a 500 (a request that fails). Remove a name to let "Try again" succeed. */ failing: string[]; /** Milliseconds to hold table reads, by table (to see the loading skeletons). */ delay: Record<string, number>; /** What `generate-plan` does: `ok` (plans ready at once), `fail-once` (the first pair of calls end as failed jobs), `stuck` (jobs stay `running`). */ generation: 'ok' | 'fail-once' | 'stuck'; /** Meal swaps the app recorded (`meal_swaps`): inserts add a row, deletes (Undo) remove it. */ mealSwaps: Record<string, unknown>[]; /** Foods the user likes or avoids (`food_preferences`). */ foodPreferences: Record<string, unknown>[]; /** Sets and reps the user changed (`exercise_edits`): inserts add a row, deletes (Undo) remove it. */ exerciseEdits: Record<string, unknown>[]; /** Ingredient swaps in meals (`meal_ingredient_edits`): inserts add a row, deletes (Undo) remove it. */ ingredientEdits: Record<string, unknown>[]; /** Foods the user logged (`food_logs`): inserts add rows, deletes remove them. */ foodLogs: Record<string, unknown>[]; /** Water logged from Quick log (`water_logs`). */ waterLogs: Record<string, unknown>[]; /** Meals the `meal-draft` function made for the user (`meal_drafts`). */ mealDrafts: Record<string, unknown>[]; /** How many `generate-plan` calls were made, to run `fail-once` once. */ generateCalls: number; /** The Stripe billing currency of the account (`entitlements.currency`): a locked customer. Null = no customer yet. */ billingCurrency: 'usd' | 'eur' | null; communityPosts: Record<string, unknown>[]; communityReactions: { post_id: string; kind: string }[]; communityReports: string[] };
  /** What the Stripe webhook would do after a successful payment. */
  completeCheckout(): void;
  writesTo(path: string): Recorded[];
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': '*',
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

function parseBody(req: Request): unknown {
  const raw = req.postData();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

const now = () => new Date().toISOString();

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);

/** The `col=eq.x` and `col=in.(a,b)` filters PostgREST applies. A filter on a column the fixture row doesn't have is ignored. */
export function applyFilters(rows: unknown[], params: URLSearchParams): unknown[] {
  let out = rows as Record<string, unknown>[];
  for (const [col, expr] of params) {
    if (RESERVED.has(col)) continue;
    const like = /^ilike\.%?(.*?)%?$/.exec(expr);
    if (like) {
      const needle = like[1].toLowerCase();
      out = out.filter((r) => !(col in r) || String(r[col]).toLowerCase().includes(needle));
      continue;
    }
    const eq = /^eq\.(.*)$/.exec(expr);
    const inn = /^in\.\((.*)\)$/.exec(expr);
    if (!eq && !inn) continue;
    const wanted = eq ? [eq[1]] : inn![1].split(',').map((v) => v.replace(/^"|"$/g, ''));
    out = out.filter((r) => !(col in r) || wanted.includes(String(r[col])));
  }
  return out;
}

export async function installFakeBackend(page: Page, opts: { checkoutUrl: string }): Promise<Backend> {
  const state: Backend['state'] = {
    entitled: false, tier: 'pro', jobs: [], memoryFacts: [], coachMessages: [], coachReplies: [], chatOffline: false, profile: null, checked: [], history: null, rpc: {}, editable: null, offline: false, checkins: [], failing: [], delay: {}, generation: 'ok', generateCalls: 0, billingCurrency: null, mealSwaps: [], foodPreferences: [], exerciseEdits: [], ingredientEdits: [], foodLogs: [], waterLogs: [], mealDrafts: [],
    communityPosts: [
      { id: 'c1', author: 'Maya', mine: false, kind: 'record', title: 'Bench 45 kg', detail: 'Up from 30 kg in 10 weeks', text: 'Small steps every week.', goal: 'bulk', place: 'home', coach_kind: 'blaze', created_at: '2026-01-01T10:00:00.000Z' },
      { id: 'c2', author: 'Jonas', mine: false, kind: 'comeback', title: 'Back after 3 weeks', detail: 'Legs day done', text: 'It counts.', goal: 'cut', place: 'gym', coach_kind: 'drop', created_at: '2026-01-01T08:00:00.000Z' },
      { id: 'c3', author: 'Leo', mine: false, kind: 'first', title: 'First pull-up', detail: 'After 6 weeks of negatives', text: 'Once.', goal: 'bulk', place: 'gym', coach_kind: 'iron', created_at: '2026-01-01T06:00:00.000Z' },
    ],
    communityReactions: [],
    communityReports: [],
  };
  const reads: Record<string, number> = {};
  const writes: Recorded[] = [];
  const functionCalls: string[] = [];
  const auth: AuthState = { confirmEmails: false, accounts: new Map(), identities: ['email'], mailbox: [] };
  const authUser = (email: string) => ({ ...(fakeSession().user as object), email, identities: [{ identity_id: 'i', provider: 'email' }], email_confirmed_at: now() });
  const authSession = (email: string) => ({ ...fakeSession(), user: authUser(email) });
  const authError = (route: Route, status: number, errorCode: string, msg: string) => json(route, { code: status, error_code: errorCode, msg }, status);
  let pendingConfirm: string | null = null;

  const doneJob = (kind: 'workout_plan' | 'nutrition_plan') => ({
    id: kind === 'workout_plan' ? '20000000-0000-4000-8000-000000000001' : '20000000-0000-4000-8000-000000000002',
    kind,
    status: 'done',
    created_at: now(),
    result: { plan: kind === 'workout_plan' ? WORKOUT_PLAN : NUTRITION_PLAN },
    error: null,
  });

  const entitlement = () => ({ user_id: USER.id, tier: state.entitled ? state.tier : 'none', status: state.entitled ? 'active' : 'none', current_period_end: state.entitled ? '2100-01-01T00:00:00Z' : null, past_due_since: null, currency: state.billingCurrency });

  const tables: Record<string, () => unknown[]> = {
    profiles: () => (state.profile ? [state.profile] : []),
    // A customer with a billing currency has an entitlement row even before a plan is active (the picker reads the lock from it).
    entitlements: () => (state.entitled || state.billingCurrency ? [entitlement()] : []),
    generation_jobs: () => state.jobs,
    exercises: () => exerciseRows(),
    recipes: () => RECIPES,
    meal_swaps: () => state.mealSwaps,
    food_preferences: () => state.foodPreferences,
    exercise_edits: () => state.exerciseEdits,
    meal_ingredient_edits: () => state.ingredientEdits,
    food_logs: () => state.foodLogs,
    water_logs: () => state.waterLogs,
    meal_drafts: () => state.mealDrafts,
    memory_facts: () => state.memoryFacts,
    coach_messages: () => state.coachMessages,
    plan_swaps: () => (state.rpc.plan_swaps as unknown[] | undefined) ?? [],
    ingredients: () => INGREDIENT_FACTS,
    plan_prices: () => PLAN_PRICES,
    shopping_list_items: () => state.checked.map((label) => ({ label, checked: true })),
    body_metrics: () => (state.history ? weightHistory(state.history) : []),
    weekly_checkins: () => state.checkins,
    set_logs: () => (state.editable ? state.editable.sets : state.history ? setLogHistory(state.history) : []),
    workout_sessions: () => (state.editable ? [state.editable.session] : state.history ? sessionHistory(state.history) : []),
  };

  await page.route(/localhost:54321/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const path = url.pathname;

    // ---- Auth
    if (path === '/auth/v1/authorize') {
      // Google / Apple in the browser: the provider's page is skipped; it sends you straight back with a code.
      const provider = url.searchParams.get('provider') ?? 'google';
      const back = url.searchParams.get('redirect_to') ?? '';
      if (!auth.identities.includes(provider)) auth.identities.push(provider);
      return route.fulfill({ status: 302, headers: { ...CORS, location: `${back}${back.includes('?') ? '&' : '?'}code=fake-${provider}-code` } });
    }
    if (path.startsWith('/auth/v1/') && path !== '/auth/v1/user' && path !== '/auth/v1/logout') {
      const body = (parseBody(req) ?? {}) as Record<string, unknown>;
      const email = String(body.email ?? '').toLowerCase();
      const grant = url.searchParams.get('grant_type');
      if (path === '/auth/v1/signup') {
        if (auth.accounts.has(email)) return json(route, { ...authUser(email), identities: [] }); // existing address: no error, no identities
        auth.accounts.set(email, { password: String(body.password ?? ''), confirmed: !auth.confirmEmails });
        if (!auth.confirmEmails) return json(route, authSession(email));
        pendingConfirm = email;
        auth.mailbox.push({ to: email, kind: 'confirm', code: 'confirm-code' });
        return json(route, { ...authUser(email), email_confirmed_at: null });
      }
      if (path === '/auth/v1/token' && grant === 'password') {
        const acct = auth.accounts.get(email);
        if (!acct || acct.password !== body.password) return authError(route, 400, 'invalid_credentials', 'Invalid login credentials');
        if (!acct.confirmed) return authError(route, 400, 'email_not_confirmed', 'Email not confirmed');
        return json(route, authSession(email));
      }
      if (path === '/auth/v1/token' && grant === 'pkce') {
        // The link in the confirmation or reset email: it confirms the pending account and starts a session.
        const target = pendingConfirm ?? [...auth.accounts.keys()][0] ?? USER.email;
        const acct = auth.accounts.get(target);
        if (acct) acct.confirmed = true;
        pendingConfirm = null;
        return json(route, authSession(target));
      }
      if (path === '/auth/v1/resend') {
        auth.mailbox.push({ to: email, kind: 'confirm', code: 'confirm-code' });
        return json(route, {});
      }
      if (path === '/auth/v1/recover') {
        auth.mailbox.push({ to: email, kind: 'reset', code: 'reset-code' });
        return json(route, {});
      }
      if (path === '/auth/v1/otp') {
        auth.mailbox.push({ to: email, kind: 'code', code: FAKE_EMAIL_CODE });
        return json(route, {});
      }
      if (path === '/auth/v1/verify') {
        if (body.token !== FAKE_EMAIL_CODE) return authError(route, 403, 'otp_expired', 'Token has expired or is invalid');
        if (!auth.accounts.has(email)) auth.accounts.set(email, { password: '', confirmed: true });
        return json(route, authSession(email));
      }
    }
    if (path === '/auth/v1/user' && method === 'PUT') {
      const body = (parseBody(req) ?? {}) as { password?: string };
      const acct = auth.accounts.get(USER.email) ?? [...auth.accounts.values()][0];
      if (acct && body.password) acct.password = body.password;
      return json(route, authUser(USER.email));
    }
    if (path === '/auth/v1/otp') return json(route, {});
    if (path === '/auth/v1/user') return json(route, { id: USER.id, email: USER.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: now(), identities: auth.identities.map((provider) => ({ identity_id: `identity-${provider}`, id: USER.id, user_id: USER.id, provider, identity_data: {}, created_at: now() })) });
    if (path === '/auth/v1/logout') return route.fulfill({ status: 204, headers: CORS });

    // ---- Edge Functions
    if (path.startsWith('/functions/v1/')) {
      const name = path.replace('/functions/v1/', '');
      functionCalls.push(name);
      writes.push({ method, path, body: parseBody(req) });
      if (name === 'generate-plan') {
        // The real function runs the LLM (free `dev` models). Here the plan is ready straight away, unless the test says otherwise.
        state.generateCalls += 1;
        const asked = parseBody(req) as { kind: 'workout_plan' | 'nutrition_plan'; update?: boolean };
        const kind = asked.kind;
        if (asked.update && state.generation === 'ok') {
          // An update is a new job next to the old one (the real function does the same), so "Go back" has a plan to return to.
          const fresh = { ...doneJob(kind), id: `40000000-0000-4000-8000-00000000000${kind === 'workout_plan' ? 1 : 2}`, created_at: '2099-01-02T00:00:00Z', source: 'user', adapt_state: null };
          state.jobs = [...(state.jobs as { id: string }[]).filter((j) => j.id !== fresh.id), fresh];
          return json(route, { jobId: fresh.id }, 202);
        }
        if (state.generation === 'fail-once' && state.generateCalls <= 2) {
          state.jobs = [...state.jobs, { ...doneJob(kind), status: 'failed', result: null, error: 'Generation failed. Try again.' }];
        } else if (state.generation === 'stuck') {
          state.jobs = [...state.jobs, { ...doneJob(kind), status: 'running', result: null }];
        } else {
          state.jobs = [...(state.jobs as { kind: string; status: string }[]).filter((j) => j.kind !== kind), doneJob(kind)];
        }
        return json(route, { jobId: doneJob(kind).id }, 202); // the id the job in state has, so a caller that follows it finds it
      }
      if (name === 'meal-draft') {
        // Makes a draft sized to the slot. `state.rpc['meal-draft']` = an HTTP status makes it fail that way.
        const asked = parseBody(req) as { request: string; slotKcal: number };
        const forced = Number((state.rpc as Record<string, unknown>)['meal-draft'] ?? 0);
        if (forced) return json(route, { error: forced === 451 ? "We couldn't use that text." : "You've used this month's new meals." }, forced);
        const name = asked.request.charAt(0).toUpperCase() + asked.request.slice(1);
        const items = [{ name: 'Oats', grams: 90, category: 'grains' }, { name: 'Egg', grams: 100, category: 'eggs' }];
        const row = { slug: 'draft-aaaa11112222', name, instructions: 'Mix. Cook.', diet: 'vegetarian', allergens: ['egg'], kcal: asked.slotKcal, protein_g: 25, carbs_g: 60, fat_g: 15, items, created_at: new Date().toISOString() };
        state.mealDrafts.push(row);
        return json(route, { draft: { slug: row.slug, name, source: 'builder', kcal: row.kcal, proteinG: 25, carbsG: 60, fatG: 15, allergens: ['egg'], diet: 'vegetarian', items, instructions: row.instructions } });
      }
      if (name === 'scan-food') {
        // A plate with rice (known) and a sauce that is not in the catalogue. `state.rpc['scan-food']` = an HTTP status makes it fail that way.
        const forced = Number((state.rpc as Record<string, unknown>)['scan-food'] ?? 0);
        if (forced) return json(route, { error: forced === 402 ? 'Photo scans come with the Pro plan.' : 'Wait a minute before the next scan.' }, forced);
        const rice = { id: 'Cooked rice', name: 'Cooked rice', per100: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 } };
        return json(route, { items: [{ name: 'white rice', grams: 150, confidence: 'high', match: { ...rice, macros: { kcal: 195, proteinG: 4.1, carbsG: 42, fatG: 0.5 } } }, { name: 'mystery sauce', grams: 40, confidence: 'low', match: null }], left: 59 });
      }
      if (name === 'barcode-lookup') {
        // Known codes: a muesli, one Open Food Facts does not have, and one where it does not answer.
        const code = (parseBody(req) as { barcode?: string } | null)?.barcode ?? '';
        functionCalls.push(`barcode-lookup:${code}`);
        if (code === '4006381333931') return json(route, { found: true, product: { name: 'Muesli', brand: 'Acme', kcal100: 360, proteinG100: 9, carbsG100: 62, fatG100: 7 } });
        if (code === '3017620422003') return json(route, { error: 'Open Food Facts did not answer.' }, 502);
        return json(route, { found: false });
      }
      if (name === 'export-data') {
        // Same builders as the real function, on the rows this fake holds.
        const format = (parseBody(req) as { format?: string } | null)?.format ?? 'zip';
        const exp = buildExport(USER.id, USER.email, Object.fromEntries(Object.entries(tables).map(([t, rows]) => [t, rows()])), new Date('2026-12-01T10:00:00Z'));
        if (format === 'pdf') return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/pdf' }, body: Buffer.from(buildSummaryPdf(exp)) });
        if (format === 'csv-text') return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/plain; charset=utf-8' }, body: buildCsvText(exp) });
        return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/octet-stream' }, body: Buffer.from(buildExportZip(exp)) });
      }
      if (name === 'stripe-checkout') {
        // Same rules as the real function: an unknown currency is refused, and a customer is held to their own currency.
        const asked = String((parseBody(req) as { currency?: string } | null)?.currency ?? '').toLowerCase();
        if (asked && !['usd', 'eur'].includes(asked)) return json(route, { error: 'Pick EUR or USD.' }, 400);
        if (state.billingCurrency && asked && asked !== state.billingCurrency) return json(route, { error: `Your account bills in ${state.billingCurrency.toUpperCase()}.`, locked: state.billingCurrency }, 409);
        return json(route, { url: opts.checkoutUrl });
      }
      if (name === 'weekly-checkin') {
        const sent = parseBody(req) as { weekStart: string };
        state.checkins = [{ week_start: sent.weekStart }];
        return json(route, { ok: true, noteKept: true });
      }
      if (name === 'track-event') return route.fulfill({ status: 204, headers: CORS });
      if (name === 'coach-chat') {
        if (state.chatOffline) return route.abort('failed');
        const asked = (parseBody(req) as { message?: string } | null)?.message ?? '';
        const next = state.coachReplies.length > 1 ? state.coachReplies.shift()! : state.coachReplies[0];
        if (next?.status && next.status !== 200) return json(route, { error: next.reply }, next.status);
        const reply = {
          reply: next?.reply ?? 'Got it. I’ll keep that in mind for your next plan.',
          action: next?.action ?? null,
          safety: next?.safety ?? false,
        };
        state.coachMessages.push({ id: `m${state.coachMessages.length + 1}`, user_id: USER.id, role: 'user', content: asked, action: null, safety: reply.safety, created_at: now() });
        state.coachMessages.push({ id: `m${state.coachMessages.length + 1}`, user_id: USER.id, role: 'assistant', content: reply.reply, action: reply.action, safety: reply.safety, created_at: now() });
        return json(route, reply);
      }
      if (name === 'community-post') {
        const body = parseBody(req) as { kind?: string; title?: string; detail?: string; text?: string } | null;
        const text = `${body?.title ?? ''} ${body?.detail ?? ''} ${body?.text ?? ''}`;
        if (/body weight|bmi|weigh in/i.test(text)) {
          return json(route, { error: "We can't post that. Keep it about your workout, without health details." }, 451);
        }
        const id = `c${state.communityPosts.length + 1}`;
        const coachKind = (state.profile?.onboarding as { coachStyle?: string } | undefined)?.coachStyle === 'hype' ? 'blaze' : 'kett';
        state.communityPosts.unshift({
          id,
          author: 'Maya',
          mine: true,
          kind: body?.kind ?? 'record',
          title: body?.title ?? '',
          detail: body?.detail ?? '',
          text: body?.text ?? '',
          goal: (state.profile?.onboarding as { goalType?: string } | undefined)?.goalType ?? 'bulk',
          place: 'gym',
          coach_kind: coachKind,
          created_at: new Date().toISOString(),
        });
        return json(route, { id });
      }
      return json(route, {});
    }

    // ---- RPC
    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.replace('/rest/v1/rpc/', '');
      if (fn === 'my_access') return json(route, state.entitled);
      if (fn === 'resolve_weekly_adapt') {
        const b = parseBody(req) as { p_week: string; p_keep: boolean };
        writes.push({ method, path, body: b });
        let n = 0;
        for (const j of state.jobs as Record<string, unknown>[]) if (j.adapt_week === b.p_week && j.adapt_state === 'new') { j.adapt_state = b.p_keep ? 'kept' : 'reverted'; n += 1; }
        return json(route, n);
      }
      if (fn === 'revert_plan_update') {
        const b = parseBody(req) as { p_job_ids: string[] };
        writes.push({ method, path, body: b });
        let n = 0;
        const jobs = state.jobs as Record<string, unknown>[];
        for (const j of jobs) {
          const older = jobs.some((o) => o.kind === j.kind && o.status === 'done' && String(o.created_at) < String(j.created_at) && o.adapt_state !== 'reverted');
          if (b.p_job_ids.includes(String(j.id)) && j.status === 'done' && !j.adapt_state && older) { j.adapt_state = 'reverted'; n += 1; }
        }
        return json(route, n);
      }
      if (fn === 'community_feed') {
        const body = (parseBody(req) as { p_tab?: string } | null) ?? {};
        const tab = body.p_tab ?? 'everyone';
        const rows = state.communityPosts
          .filter((p) => !state.communityReports.includes(String(p.id)))
          .filter((p) => {
            if (tab === 'everyone') return true;
            if (tab === 'comebacks') return p.kind === 'comeback';
            if (tab === 'firsts') return p.kind === 'first';
            return p.goal === 'bulk' && p.place === 'gym';
          })
          .map((p) => ({
            ...p,
            me_too: state.communityReactions.filter((r) => r.post_id === p.id && r.kind === 'me_too').length,
            inspired: state.communityReactions.filter((r) => r.post_id === p.id && r.kind === 'inspired').length,
            high_five: state.communityReactions.filter((r) => r.post_id === p.id && r.kind === 'high_five').length,
            my_reactions: state.communityReactions.filter((r) => r.post_id === p.id).map((r) => r.kind),
          }));
        return json(route, rows);
      }
      return json(route, state.rpc[fn] ?? []);
    }

    // ---- Tables
    if (path.startsWith('/rest/v1/')) {
      const table = path.replace('/rest/v1/', '');
      if (method === 'GET' || method === 'HEAD') {
        reads[table] = (reads[table] ?? 0) + 1;
        if (state.delay[table]) await new Promise((r) => setTimeout(r, state.delay[table]));
        if (state.failing.includes(table)) return json(route, { message: 'The fake backend is set to fail this table.' }, 500);
        return json(route, applyFilters((tables[table] ?? (() => []))(), url.searchParams));
      }
      const body = parseBody(req);
      if (state.offline && (table === 'set_logs' || table === 'workout_sessions' || table === 'meal_swaps' || table === 'profiles')) return route.fulfill({ status: 503, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"message":"offline"}' });
      if (table === 'plan_swaps') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          const list = ((state.rpc.plan_swaps as Record<string, unknown>[] | undefined) ?? []).filter((r) => r.id !== wanted);
          state.rpc.plan_swaps = list;
        } else if (body && !Array.isArray(body)) {
          const list = ((state.rpc.plan_swaps as Record<string, unknown>[] | undefined) ?? []).concat({ created_at: now(), ...(body as object) });
          state.rpc.plan_swaps = list;
        }
      }
      writes.push({ method, path, body });
      const ed = state.editable;
      if (ed && (table === 'set_logs' || table === 'workout_sessions')) {
        const wantedId = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
        if (method === 'DELETE' && wantedId) {
          if (table === 'set_logs') ed.sets = ed.sets.filter((r: { id: string }) => r.id !== wantedId);
          else if (wantedId === ed.session.id) state.editable = null;
        } else if (table === 'set_logs' && body && !Array.isArray(body)) {
          // An upsert by id: change the stored row (the queued correction carries the whole row).
          const row = body as Record<string, unknown>;
          ed.sets = ed.sets.map((r: { id: string }) => (r.id === row.id ? { ...r, reps: row.reps, weight_kg: row.weight_kg, rpe: row.rpe } : r)) as typeof ed.sets;
        }
      }
      if (table === 'meal_swaps') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          state.mealSwaps = state.mealSwaps.filter((r) => r.id !== wanted);
        } else if (body && !Array.isArray(body)) state.mealSwaps.push({ created_at: new Date().toISOString(), portions: null, ...(body as object) });
      }
      if (table === 'meal_ingredient_edits') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          state.ingredientEdits = state.ingredientEdits.filter((r) => r.id !== wanted);
        } else if (body && !Array.isArray(body)) {
          const row = { id: `60000000-0000-4000-8000-${String(state.ingredientEdits.length + 1).padStart(12, '0')}`, created_at: new Date().toISOString(), ...(body as object) };
          state.ingredientEdits.push(row);
          return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(row) });
        }
      }
      if (table === 'food_logs') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          state.foodLogs = state.foodLogs.filter((r) => r.id !== wanted);
        } else if (body) {
          const added = (Array.isArray(body) ? body : [body]).map((raw, i) => ({ id: `70000000-0000-4000-8000-${String(state.foodLogs.length + i + 1).padStart(12, '0')}`, logged_at: new Date().toISOString(), ...(raw as object) }));
          state.foodLogs.push(...added);
          return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(added.map((r) => ({ id: r.id }))) });
        }
      }
      if (table === 'water_logs') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          state.waterLogs = state.waterLogs.filter((r) => r.id !== wanted);
        } else if (body && !Array.isArray(body)) {
          const row = { id: `80000000-0000-4000-8000-${String(state.waterLogs.length + 1).padStart(12, '0')}`, logged_at: new Date().toISOString(), ...(body as object) };
          state.waterLogs.push(row);
          return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(row) });
        }
      }
      if (table === 'exercise_edits') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          state.exerciseEdits = state.exerciseEdits.filter((r) => r.id !== wanted);
        } else if (body && !Array.isArray(body)) {
          const row = { id: `50000000-0000-4000-8000-${String(state.exerciseEdits.length + 1).padStart(12, '0')}`, created_at: new Date().toISOString(), ...(body as object) };
          state.exerciseEdits.push(row);
          return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(row) });
        }
      }
      if (table === 'food_preferences') {
        if (method === 'DELETE') {
          const wanted = /^eq\.(.*)$/.exec(url.searchParams.get('id') ?? '')?.[1];
          state.foodPreferences = state.foodPreferences.filter((r) => r.id !== wanted);
        } else if (body && !Array.isArray(body)) {
          const row = { id: `00000000-0000-4000-8000-${String(state.foodPreferences.length + 1).padStart(12, '0')}`, created_at: new Date().toISOString(), ...(body as object) };
          state.foodPreferences.push(row);
          return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(row) });
        }
      }
      if (table === 'profiles' && body && !Array.isArray(body)) state.profile = { ...(state.profile ?? {}), ...(body as object) };
      if (table === 'shopping_list_items' && body && !Array.isArray(body)) {
        const row = body as { label: string; checked: boolean };
        state.checked = row.checked ? [...new Set([...state.checked, row.label])] : state.checked.filter((l) => l !== row.label);
      }
      if (table === 'community_reactions') {
        if (method === 'DELETE') {
          const postId = url.searchParams.get('post_id')?.replace(/^eq\./, '');
          const kind = url.searchParams.get('kind')?.replace(/^eq\./, '');
          state.communityReactions = state.communityReactions.filter((r) => !(r.post_id === postId && (!kind || r.kind === kind)));
          return route.fulfill({ status: 204, headers: CORS });
        }
        const body = parseBody(req) as { post_id?: string; kind?: string } | null;
        if (body?.post_id && body?.kind) state.communityReactions.push({ post_id: body.post_id, kind: body.kind });
        return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: '[]' });
      }
      if (table === 'community_reports') {
        const body = parseBody(req) as { post_id?: string } | null;
        if (body?.post_id && !state.communityReports.includes(body.post_id)) state.communityReports.push(body.post_id);
        return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: '[]' });
      }
      if (method === 'DELETE') return route.fulfill({ status: 204, headers: CORS });
      return route.fulfill({ status: 201, headers: { ...CORS, 'content-type': 'application/json' }, body: '[]' });
    }

    return json(route, { error: `unhandled ${method} ${path}` }, 404);
  });

  return {
    auth,
    writes,
    functionCalls,
    reads,
    state,
    completeCheckout: () => {
      state.entitled = true;
    },
    writesTo: (p) => writes.filter((w) => w.path.endsWith(p)),
  };
}
