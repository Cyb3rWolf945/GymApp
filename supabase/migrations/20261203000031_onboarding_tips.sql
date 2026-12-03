-- #216: which first-visit tours the user has seen, per page: {"today": true, ...}. Stored per user so a tour does not come back on
-- another device. RLS and grants are unchanged: profiles are own-row only and the user updates their own row.
alter table public.profiles
  add column onboarding_tips_seen jsonb not null default '{}'::jsonb check (jsonb_typeof(onboarding_tips_seen) = 'object');
