# Security review and launch checklist (E-28)

Reviewed on `main` before the production deploy (E-24). Every row says what proves it, so a future change cannot quietly undo it.
The automated parts run in `pnpm test`; the rest is for the owner.

## Automated (fails CI if broken)

| Check | Proof |
|---|---|
| RLS on every public table | `packages/shared/src/db/schema.test.ts` → "is enabled on every public table"; table groups must cover the schema |
| Users cannot read or write another user's rows | `schema.test.ts` → RLS cross-user tests; entitlements read-only for users |
| Server-only tables unreachable by clients (no grant, no policy) | `schema.test.ts` and `packages/shared/src/security/audit.test.ts` |
| `anon` reads only `plan_prices` (the public price list) | `audit.test.ts` |
| Every non-server-only table has a policy; no write policy is open to everyone | `audit.test.ts` |
| Service-role key never in the mobile app, never in a public env name, admin factory is `server-only` and not imported by a client component | `audit.test.ts` |
| `.env` files not tracked and ignored; no secret patterns in the tree | `audit.test.ts` + `pnpm check:secrets` (`scripts/secrets-matcher.mjs`) |
| `.env.example` lists every env var the code reads | `.env.example` completeness test (#293) |
| Guardrail red-team set (`RED_TEAM`) is caught | `packages/shared/src/ai/guardrails.test.ts`, `redteam.ts` |
| Prod profile has no `:free` model; `data_collection: deny` in prod only; `prod` also needs `APP_ENV=production` | `packages/shared/src/ai/ai.test.ts` |
| Stripe webhook: signature verified on the raw body first, then idempotent by `event.id`, then handled | `audit.test.ts` (order of the three steps) + `packages/shared/src/payments` tests |
| Every edge function is classified: user JWT (`auth.getUser`), service key bearer (cron), or Stripe signature. A new function fails the test until classified | `audit.test.ts` |
| Access is decided server-side: tier and quota in `decideGeneration`, entitlement via `has_access` / `my_access` | `plan.test.ts`, `schema.test.ts` (`has_access`) |
| `generate-plan` rate limiting: one running job per user and kind (double taps return the same job), monthly quota by tier, one free generation per kind, stale jobs swept | `audit.test.ts` + `plan.test.ts` |

## Findings

- No blocking finding. RLS, grants, key handling, webhook and prompt-injection rules hold.
- Rate limiting for `generate-plan` is a quota and a running-job guard, not a per-second limiter. That fits the cost risk (each run is capped by tier) and needs no extra table.
  If abuse shows up in `ai_call_logs`, add a per-minute cap then.
- `scan-food` limits (60 / 500 photos a month, 5 a minute) are enforced from `ai_call_logs`, server-side.

## Owner steps (need keys or the live project; not done here)

- [ ] Set a spend limit on the OpenRouter key (dashboard → Keys → Limit).
- [ ] After E-24 (production deploy), re-check on the live project:
  - [ ] RLS on every table: run the SQL below and expect no rows.
  - [ ] Edge function secrets are set (`SUPABASE_SERVICE_ROLE_KEY` never in any `EXPO_PUBLIC_*` / `NEXT_PUBLIC_*` var in Vercel or EAS).
  - [ ] `MODEL_PROFILE=prod` and `APP_ENV=production` on the functions.
  - [ ] Stripe is on live keys only at launch, webhook endpoint uses the live signing secret.
- [ ] Delete the test account `fuelift.pro@example.com` (manual Pro entitlement) before launch.
- [ ] Apply the pending migrations and deploy the functions listed in the open PRs (`supabase db push`, `supabase functions deploy …`).

```sql
-- Expect zero rows: public tables without RLS.
select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- Expect zero rows: anon grants other than the price list.
select table_name, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon' and table_name <> 'plan_prices';
```
