-- #360: Community posts, reactions and reports (docs/DESIGN.md §5.10 and §6). A post holds workout facts and the person's own
-- words only: no body measurements, no photos. Posts are written by the `community-post` Edge Function, so the person's text
-- always passes the guardrail first; that is why signed-in users have no insert or update grant on the table.

-- True when a text reads like a body measurement or another health field. "Bench 45 kg" is a workout fact and passes.
create function public.community_health_text(t text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(t, '') ~* '(body ?weight|body ?fat|\mbmi\M|\mwaist\M|\mhips?\M *[0-9]|chest measurement|\mi (now )?weigh|\mweigh(ed|ing|t)? (in|is|was|now)\M|\mweight[- ]?(loss|gain)\M|(lost|gained|dropped|down|up) [0-9]+([.,][0-9]+)? ?(kg|kgs|kilos|lb|lbs|pounds)\M|blood pressure|resting heart|cholesterol|pregnan)'
$$;

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade, -- the author
  kind text not null check (kind in ('record', 'first', 'comeback', 'milestone')),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  detail text not null default '' check (char_length(detail) <= 160),
  "text" text not null default '' check (char_length("text") <= 280),
  goal text,
  place text check (place in ('gym', 'basic', 'home', 'none')),
  coach_kind text check (coach_kind in ('kett', 'drop', 'blaze', 'iron')),
  created_at timestamptz not null default now(),
  hidden boolean not null default false, -- set by the admin
  constraint community_posts_no_health_fields check (
    not public.community_health_text(title) and not public.community_health_text(detail) and not public.community_health_text("text")
  )
);
create index community_posts_feed_idx on public.community_posts (created_at desc, id desc);
create index community_posts_user_idx on public.community_posts (user_id);

-- Where a person trains, as one of the four places of the quiz.
create function public.community_place(onboarding jsonb) returns text
language sql immutable set search_path = '' as $$
  select case
    when coalesce(onboarding -> 'equipment', '[]') ? 'full_gym' then 'gym'
    when coalesce(onboarding -> 'equipment', '[]') ? 'basic_gym' then 'basic'
    when coalesce(onboarding -> 'equipment', '[]') <@ '["bodyweight"]'::jsonb then 'none'
    else 'home'
  end
$$;

-- Goal, place and coach come from the author's own profile, never from the request.
create function public.community_post_facts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select p.onboarding ->> 'goalType', public.community_place(p.onboarding),
         case p.coach_style when 'calm' then 'drop' when 'hype' then 'blaze' when 'direct' then 'iron' else 'kett' end
    into new.goal, new.place, new.coach_kind
    from public.profiles p where p.user_id = new.user_id;
  return new;
end
$$;
revoke execute on function public.community_post_facts() from public, anon, authenticated;
create trigger community_post_facts before insert on public.community_posts for each row execute function public.community_post_facts();

create table public.community_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('me_too', 'inspired', 'high_five')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);
create index community_reactions_user_idx on public.community_reactions (user_id);

-- A report hides the post for the person who reported it and puts it on the admin's list.
create table public.community_reports (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index community_reports_user_idx on public.community_reports (user_id);

-- Whether the caller reported a post. A definer function, because the two tables' policies would otherwise call each other.
create function public.community_reported(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_reports r where r.post_id = post and r.user_id = (select auth.uid()))
$$;
revoke execute on function public.community_reported(uuid) from public, anon;
grant execute on function public.community_reported(uuid) to authenticated;

alter table public.community_posts enable row level security;
-- Anyone signed in reads visible posts (not hidden, not reported by them); the author always sees their own.
create policy community_posts_select on public.community_posts for select to authenticated using (
  user_id = (select auth.uid())
  or (not hidden and not public.community_reported(id))
);
create policy community_posts_delete on public.community_posts for delete to authenticated using (user_id = (select auth.uid()));
grant select, delete on public.community_posts to authenticated;

alter table public.community_reactions enable row level security;
create policy community_reactions_select on public.community_reactions for select to authenticated using (user_id = (select auth.uid()));
-- Only on a post the person can see (the subquery runs under the posts policy).
create policy community_reactions_insert on public.community_reactions for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.community_posts p where p.id = post_id)
);
create policy community_reactions_delete on public.community_reactions for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.community_reactions to authenticated;

alter table public.community_reports enable row level security;
create policy community_reports_select on public.community_reports for select to authenticated using (user_id = (select auth.uid()));
create policy community_reports_insert on public.community_reports for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.community_posts p where p.id = post_id and p.user_id <> (select auth.uid()))
);
grant select, insert on public.community_reports to authenticated;
-- service_role gets access from the default privileges (the function writes posts; the admin reads reports and sets `hidden`).

-- One row per text check (post, edit or refused text), so model calls stay within a daily limit. Rows older than a day are
-- removed as new ones come in. Service role only.
create table public.community_checks (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index community_checks_user_idx on public.community_checks (user_id, at desc);
alter table public.community_checks enable row level security;

-- Count and record in one step (the lock keeps a burst of requests from all passing).
create function public.community_take_check(p_user uuid, p_max int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('community_check:' || p_user::text, 0));
  delete from public.community_checks c where c.user_id = p_user and c.at < now() - interval '1 day';
  if (select count(*) from public.community_checks c where c.user_id = p_user) >= p_max then
    return false;
  end if;
  insert into public.community_checks (user_id) values (p_user);
  return true;
end
$$;
revoke execute on function public.community_take_check(uuid, int) from public, anon, authenticated;
grant execute on function public.community_take_check(uuid, int) to service_role;

-- The admin's list: reported posts, most reported first. Service role only.
create view public.community_flagged with (security_invoker = true) as
  select p.id, p.user_id, p.kind, p.title, p.detail, p."text", p.hidden, count(*)::int as reports, min(r.created_at) as first_report_at
  from public.community_posts p join public.community_reports r on r.post_id = p.id
  group by p.id
  order by reports desc, first_report_at;
revoke all on public.community_flagged from anon, authenticated;

-- One page of the feed, newest first. It runs as owner to count everyone's reactions, so it applies the visibility rule itself.
-- `like_you` = same goal and same place as the caller. Pass the last row's time and id to get the next page.
create function public.community_feed(p_tab text default 'everyone', p_limit int default 20, p_before timestamptz default null, p_before_id uuid default null)
returns table (
  id uuid, author text, mine boolean, kind text, title text, detail text, "text" text, goal text, place text, coach_kind text,
  created_at timestamptz, me_too int, inspired int, high_five int, my_reactions text[]
)
language sql stable security definer set search_path = '' as $$
  with me as (
    select (select auth.uid()) as uid,
           (select pr.onboarding ->> 'goalType' from public.profiles pr where pr.user_id = (select auth.uid())) as goal,
           (select public.community_place(pr.onboarding) from public.profiles pr where pr.user_id = (select auth.uid())) as place
  )
  select p.id,
         coalesce(nullif(split_part(btrim(a.display_name), ' ', 1), ''), 'Someone'),
         p.user_id = me.uid,
         p.kind, p.title, p.detail, p."text", p.goal, p.place, p.coach_kind, p.created_at,
         (select count(*)::int from public.community_reactions x where x.post_id = p.id and x.kind = 'me_too'),
         (select count(*)::int from public.community_reactions x where x.post_id = p.id and x.kind = 'inspired'),
         (select count(*)::int from public.community_reactions x where x.post_id = p.id and x.kind = 'high_five'),
         coalesce((select array_agg(x.kind order by x.kind) from public.community_reactions x where x.post_id = p.id and x.user_id = me.uid), '{}')
  from public.community_posts p
  cross join me
  left join public.profiles a on a.user_id = p.user_id
  where me.uid is not null
    and (p.user_id = me.uid or (not p.hidden and not exists (select 1 from public.community_reports r where r.post_id = p.id and r.user_id = me.uid)))
    and case p_tab
          when 'everyone' then true
          when 'like_you' then p.goal = me.goal and p.place = me.place
          when 'comebacks' then p.kind = 'comeback'
          when 'firsts' then p.kind = 'first'
          else false
        end
    and (p_before is null or (p.created_at, p.id) < (p_before, p_before_id))
  order by p.created_at desc, p.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
revoke execute on function public.community_feed(text, int, timestamptz, uuid) from public, anon;
grant execute on function public.community_feed(text, int, timestamptz, uuid) to authenticated;
