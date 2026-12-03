-- #215: foods the user likes, wants to avoid, and favourite meals. Free text (short), own rows only.
-- Preferences only rank the options: allergens and diet are always checked on their own and never relaxed.
create table public.food_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('like', 'avoid', 'favourite')),
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index food_preferences_unique on public.food_preferences (user_id, kind, lower(name));
create index on public.food_preferences (user_id, created_at);

alter table public.food_preferences enable row level security;
create policy food_preferences_select on public.food_preferences for select to authenticated using (user_id = auth.uid());
create policy food_preferences_insert on public.food_preferences for insert to authenticated with check (user_id = auth.uid());
create policy food_preferences_delete on public.food_preferences for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.food_preferences to authenticated;
-- service_role gets access from the default privileges (data export and account deletion run with it).

-- "Edit a meal": changing the portions of the meal in a slot is a swap of the recipe for itself with new portions.
alter table public.meal_swaps drop constraint if exists meal_swaps_check;
alter table public.meal_swaps add constraint meal_swaps_distinct_or_portions check (from_slug <> to_slug or portions is not null);
