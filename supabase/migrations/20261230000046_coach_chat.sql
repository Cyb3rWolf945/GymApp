-- T28 Coach chat (Elite): the user's messages and the coach's replies, one row each.
-- Written by the `coach-chat` Edge Function (service role). Signed-in users read and send their own rows through RLS.

create table public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 4000),
  action jsonb,
  safety boolean not null default false,
  created_at timestamptz not null default now()
);

create index coach_messages_user_created_idx on public.coach_messages (user_id, created_at desc);

alter table public.coach_messages enable row level security;

create policy coach_messages_select on public.coach_messages for select to authenticated using (user_id = (select auth.uid()));
create policy coach_messages_insert on public.coach_messages for insert to authenticated with check (user_id = (select auth.uid()));

grant select, insert on public.coach_messages to authenticated;
