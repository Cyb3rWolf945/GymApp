-- #215: the user swaps one ingredient of a meal for another ("tofu instead of chicken"). Stored like portions, against the nutrition plan
-- job: the app applies the newest swap of each ingredient on top of the plan, totals and shopping list follow, and Undo deletes the row.
-- Own rows only. The replacement keeps the grams of the ingredient it replaces; allergens and diet are checked by the app before saving
-- and again when the plan is shown (an edit that breaks them is ignored).
create table public.meal_ingredient_edits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.generation_jobs(id) on delete cascade,
  day_index int not null check (day_index >= 0),
  meal_index int not null check (meal_index >= 0),
  -- The recipe the meal had when the edit was made: if the meal is swapped for another recipe, the edit no longer applies.
  recipe_slug text not null check (char_length(recipe_slug) between 1 and 100),
  from_ingredient text not null check (char_length(from_ingredient) between 1 and 100),
  to_ingredient text not null check (char_length(to_ingredient) between 1 and 100),
  created_at timestamptz not null default now(),
  check (from_ingredient <> to_ingredient)
);
create index on public.meal_ingredient_edits (job_id);
create index on public.meal_ingredient_edits (user_id, created_at);

alter table public.meal_ingredient_edits enable row level security;
create policy meal_ingredient_edits_select on public.meal_ingredient_edits for select to authenticated using (user_id = auth.uid());
create policy meal_ingredient_edits_insert on public.meal_ingredient_edits for insert to authenticated with check (user_id = auth.uid());
create policy meal_ingredient_edits_delete on public.meal_ingredient_edits for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.meal_ingredient_edits to authenticated;
-- service_role gets access from the default privileges (data export and account deletion run with it).
