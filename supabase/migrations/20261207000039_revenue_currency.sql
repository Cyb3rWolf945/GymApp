-- E-69: revenue per currency. Stripe settles every charge in the account's balance currency (USD) and reports the amount it
-- actually received, so `gross_usd`, `fees_usd` and `refunds_usd` stay the SETTLED amounts (Stripe's own conversion, never ours).
-- The new columns keep what the customer paid in their own currency, so the admin can show revenue per currency next to the total.
-- No grant changes: `revenue_daily` and the view stay server-only (service role).

alter table public.revenue_daily add column currency text not null default 'usd' check (currency in ('usd', 'eur'));
alter table public.revenue_daily add column gross_local numeric not null default 0;
alter table public.revenue_daily add column refunds_local numeric not null default 0;
-- Everything before this migration was charged in USD: the local amounts equal the settled ones.
update public.revenue_daily set gross_local = gross_usd, refunds_local = refunds_usd;

alter table public.revenue_daily drop constraint revenue_daily_pkey;
alter table public.revenue_daily add primary key (day, tier, currency);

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
         refunds_local
    from public.revenue_daily;
