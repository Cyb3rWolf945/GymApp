-- #271: a meal the user asked for that no library recipe matches. The `meal-draft` Edge Function composes it from OUR ingredients (first
-- without a model, then, within the monthly cap, with one planner call), checks allergens and diet, scales it to the slot, and saves it
-- here. The app reads it like a recipe (slug `draft-...`): it shows in the swap sheet and, once chosen, in the plan.
-- Own rows only. The user may read and delete their drafts; only the function (service role) creates them, so the numbers are always ours.
create table public.meal_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^draft-[a-f0-9]{8,32}$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  -- What the user typed. Free text: it is only ever sent to a model inside delimiter tags, after the guardrail pre-filter.
  request text not null check (char_length(request) between 2 and 120),
  source text not null check (source in ('builder', 'llm')),
  slot_name text,
  instructions text,
  -- [{ "name": "Chicken breast", "grams": 150, "category": "meat" }]: names from `ingredients`, grams for the whole meal (one serving).
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 2 and 8),
  diet text not null check (diet in ('omnivore', 'vegetarian', 'vegan')),
  allergens text[] not null default '{}' check (allergens <@ array['gluten','lactose','nuts','shellfish','egg','soy','fish']::text[]),
  kcal numeric not null check (kcal between 50 and 3000),
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  created_at timestamptz not null default now()
);
create index on public.meal_drafts (user_id, created_at desc);

alter table public.meal_drafts enable row level security;
create policy meal_drafts_select on public.meal_drafts for select to authenticated using (user_id = auth.uid());
create policy meal_drafts_delete on public.meal_drafts for delete to authenticated using (user_id = auth.uid());
grant select, delete on public.meal_drafts to authenticated;
-- service_role gets access from the default privileges (the function inserts; export and account deletion read and delete).

-- A model-made draft is a generation: it counts against the monthly generation quota like a plan does.
alter table public.generation_jobs drop constraint generation_jobs_kind_check;
alter table public.generation_jobs add constraint generation_jobs_kind_check check (kind in ('workout_plan','nutrition_plan','meal_draft'));
