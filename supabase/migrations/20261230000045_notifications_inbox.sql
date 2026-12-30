-- #364: Notifications inbox (docs/DESIGN.md §5.12 inbox, §5.13 push rules). Every reminder we push is also kept as a row
-- so the app has an inbox with an unread dot and one action per item. Rows are written by the `send-reminders` Edge
-- Function (service role): signed-in users can read their own rows and mark them read (`read_at`), nothing else.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('workout', 'missed', 'record', 'rest', 'meal')),
  title text not null,
  detail text not null default '',
  -- The one button under the row: its label ("Start", "See", "Move") and where it opens.
  action_label text not null default '',
  action_route text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
-- Own rows only. No insert or delete policy: the server writes the rows, and a person clears nothing by hand.
create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, update on public.notifications to authenticated;

-- Push rules (§5.13): at most 3 a day, never in quiet hours (default 22:00 to 07:00). Quiet hours live on the device
-- token, because they depend on the phone's local clock; the defaults keep every existing token working.
alter table public.push_tokens
  add column quiet_start int not null default 22 check (quiet_start between 0 and 23),
  add column quiet_end int not null default 7 check (quiet_end between 0 and 23);

-- The function already exists from 20261125000021_push_reminders.sql: drop it first, because the return type changes.
drop function public.reminder_candidates(timestamptz);

-- Tokens due a reminder right now: enabled, the local hour matches, none sent today (local), fewer than 3 pushes today
-- (local) and the local hour is not inside the token's quiet hours (a window that wraps past midnight when start > end).
create function public.reminder_candidates(p_now timestamptz default now())
returns table (user_id uuid, token_id uuid, token text, tz text, local_date date, iso_weekday int, display_name text, quiet_start smallint, quiet_end smallint)
language sql stable security invoker set search_path = public as $$
  select t.user_id, t.id, t.token, t.tz,
         (p_now at time zone t.tz)::date,
         extract(isodow from (p_now at time zone t.tz))::int,
         p.display_name,
         t.quiet_start, t.quiet_end
  from public.push_tokens t
  join public.profiles p on p.user_id = t.user_id
  where t.enabled
    and extract(hour from (p_now at time zone t.tz))::int = t.remind_hour
    and t.last_sent_on is distinct from (p_now at time zone t.tz)::date
    and not (case when t.quiet_start > t.quiet_end
                  then extract(hour from (p_now at time zone t.tz))::int >= t.quiet_start
                    or extract(hour from (p_now at time zone t.tz))::int < t.quiet_end
                  else extract(hour from (p_now at time zone t.tz))::int >= t.quiet_start
                    and extract(hour from (p_now at time zone t.tz))::int < t.quiet_end end)
    and (select count(*) from public.notifications n
          where n.user_id = t.user_id
            and (n.created_at at time zone t.tz)::date = (p_now at time zone t.tz)::date) < 3;
$$;
revoke all on function public.reminder_candidates(timestamptz) from public, anon, authenticated;
grant execute on function public.reminder_candidates(timestamptz) to service_role;
