-- #351: water the user logged from Quick log, one row per glass. Own rows only (health data, GDPR).
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  logged_at timestamptz not null default now(),
  ml int not null check (ml between 1 and 2000)
);
create index water_logs_user_logged_at_idx on public.water_logs (user_id, logged_at desc);

alter table public.water_logs enable row level security;
create policy water_logs_select on public.water_logs for select to authenticated using (user_id = (select auth.uid()));
create policy water_logs_insert on public.water_logs for insert to authenticated with check (user_id = (select auth.uid()));
create policy water_logs_delete on public.water_logs for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.water_logs to authenticated;
-- service_role gets access from the default privileges (data export and account deletion run with it).
