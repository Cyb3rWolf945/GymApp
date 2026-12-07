-- E-69: pay in EUR or USD. One Stripe Price per plan carries both currencies (currency_options), so `lookup_key`s and
-- `stripe_price_id`s stay the same: this table only holds what the app shows. USD stays the default.
-- Grants are unchanged: `plan_prices` is select-only for anon and authenticated (see 20261125000023_role_grants.sql).

alter table public.plan_prices add column currency text not null default 'usd' check (currency in ('usd', 'eur'));
alter table public.plan_prices drop constraint plan_prices_pkey;
alter table public.plan_prices add primary key (lookup_key, variant, currency);

-- EUR prices are VAT-inclusive (EU consumer rule). The numbers mirror USD; the owner can change them here or in the table.
insert into public.plan_prices (lookup_key, tier, interval, cents, currency) values
  ('basic_monthly', 'basic', 'month', 999, 'eur'),  ('basic_annual', 'basic', 'year', 5999, 'eur'),
  ('pro_monthly', 'pro', 'month', 1999, 'eur'),     ('pro_annual', 'pro', 'year', 11999, 'eur'),
  ('elite_monthly', 'elite', 'month', 2499, 'eur'), ('elite_annual', 'elite', 'year', 14999, 'eur');

-- The user's chosen currency (saved from the switch), and the currency of their Stripe subscription. A Stripe customer
-- can only be billed in one currency, so `entitlements.currency` (written by the webhook, server only) locks the picker.
alter table public.profiles add column currency text check (currency in ('usd', 'eur'));
alter table public.entitlements add column currency text check (currency in ('usd', 'eur'));
