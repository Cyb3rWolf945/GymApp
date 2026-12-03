-- #220: the user changes the sets and reps of an exercise in their plan. Stored like swaps, against the plan job: the app
-- applies the newest edit of each exercise on top of the generated plan, and Undo deletes the row. Own rows only.
-- The bounds are the plan schema's own (sets 1 to 8, reps 1 to 50), so an edited plan always passes the same validation.
create table public.exercise_edits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.generation_jobs(id) on delete cascade,
  day_index int not null check (day_index >= 0),
  exercise_slug text not null check (char_length(exercise_slug) between 1 and 100),
  sets int not null check (sets between 1 and 8),
  reps_min int not null check (reps_min between 1 and 50),
  reps_max int not null check (reps_max between 1 and 50),
  created_at timestamptz not null default now(),
  check (reps_min <= reps_max)
);
create index on public.exercise_edits (job_id);
create index on public.exercise_edits (user_id, created_at);

alter table public.exercise_edits enable row level security;
create policy exercise_edits_select on public.exercise_edits for select to authenticated using (user_id = auth.uid());
create policy exercise_edits_insert on public.exercise_edits for insert to authenticated with check (user_id = auth.uid());
create policy exercise_edits_delete on public.exercise_edits for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.exercise_edits to authenticated;
-- service_role gets access from the default privileges (data export and account deletion run with it).
