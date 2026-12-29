-- #350: a fourth coach style, `friendly` (the mascot Kett), which is the default for new profiles. Saved styles are kept.
-- The table's RLS policies and grants are unchanged.
alter table public.profiles drop constraint profiles_coach_style_check;
alter table public.profiles add constraint profiles_coach_style_check check (coach_style in ('friendly', 'calm', 'direct', 'hype'));
alter table public.profiles alter column coach_style set default 'friendly';
