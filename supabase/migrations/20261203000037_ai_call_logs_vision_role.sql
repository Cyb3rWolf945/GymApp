-- #139: the food scanner calls a vision model, logged like every other model call (metadata only, never the photo).
-- The `role` column only allowed planner, qa and light.
alter table public.ai_call_logs drop constraint if exists ai_call_logs_role_check;
alter table public.ai_call_logs add constraint ai_call_logs_role_check check (role in ('planner', 'qa', 'light', 'vision'));
