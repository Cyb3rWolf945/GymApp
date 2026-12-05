-- #139: what the user actually ate: one row per food, logged by hand, by barcode or from a photo (the photo is never stored).
-- Calories and macros are the numbers the app worked out from our catalogue or Open Food Facts for the logged grams; they
-- are stored so a later change to the catalogue does not rewrite someone's past days. Own rows only (health data, GDPR).
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  logged_at timestamptz not null default now(),
  meal_slot text not null default 'snack' check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  source text not null check (source in ('manual', 'barcode', 'photo')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  grams numeric(7, 1) not null check (grams > 0 and grams <= 5000),
  kcal int not null check (kcal between 0 and 10000),
  protein_g numeric(6, 1) not null default 0 check (protein_g between 0 and 1000),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g between 0 and 1000),
  fat_g numeric(6, 1) not null default 0 check (fat_g between 0 and 1000),
  -- The catalogue ingredient slug or the Open Food Facts barcode the numbers came from (null for a typed-in food).
  food_ref text check (food_ref is null or char_length(food_ref) between 1 and 100),
  created_at timestamptz not null default now()
);
create index on public.food_logs (user_id, logged_at desc);

alter table public.food_logs enable row level security;
create policy food_logs_select on public.food_logs for select to authenticated using (user_id = auth.uid());
create policy food_logs_insert on public.food_logs for insert to authenticated with check (user_id = auth.uid());
create policy food_logs_update on public.food_logs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy food_logs_delete on public.food_logs for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.food_logs to authenticated;
-- service_role gets access from the default privileges (data export and account deletion run with it).
