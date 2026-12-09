-- E-35 leftovers: a daily MRR snapshot (for the MRR trend), the new-vs-renewal split of revenue, and Stripe webhook failures
-- (for the admin alert). All three are admin data: RLS on, no policy for signed-in users, service role only.

-- Revenue: how much of the gross came from the first charge of a subscription (the rest are renewals and other charges).
alter table public.revenue_daily add column new_gross_usd numeric not null default 0;

-- New columns go last so the view can be replaced in place (its grants stay as they were).
create or replace view public.revenue_net_daily with (security_invoker = true) as
  select day,
         tier,
         gross_usd,
         fees_usd,
         refunds_usd,
         gross_usd - fees_usd - refunds_usd as net_usd,
         currency,
         gross_local,
         refunds_local,
         new_gross_usd
    from public.revenue_daily;

-- One row per day and tier: paying subscribers and their monthly recurring revenue (USD cents), written daily by stripe-reconcile.
create table public.mrr_daily (
  day date not null,
  tier public.tier not null,
  subs integer not null default 0 check (subs >= 0),
  mrr_cents integer not null default 0 check (mrr_cents >= 0),
  primary key (day, tier)
);
alter table public.mrr_daily enable row level security;
grant select, insert, update, delete on public.mrr_daily to service_role;

-- A Stripe event that failed to process. The event row in `stripe_events` is removed so Stripe retries; this keeps the trace.
-- `resolved_at` is set when a later delivery of the same event succeeds. Never stores the payload (it holds customer data).
create table public.stripe_webhook_failures (
  event_id text primary key,
  type text not null,
  attempts integer not null default 1 check (attempts >= 1),
  first_failed_at timestamptz not null default now(),
  last_failed_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.stripe_webhook_failures enable row level security;
grant select, insert, update, delete on public.stripe_webhook_failures to service_role;
