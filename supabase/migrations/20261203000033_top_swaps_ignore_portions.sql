-- A portions change is stored as a swap of a meal for itself; it is not a swap, so the "most swapped" list ignores it.
create or replace function public.top_swaps(p_limit int default 10)
returns table (kind text, name text, swaps int)
language sql stable security invoker set search_path = public as $$
  (select 'exercise'::text, e.name, count(*)::int from public.plan_swaps s join public.exercises e on e.slug = s.from_slug
    group by e.name order by count(*) desc, e.name limit p_limit)
  union all
  (select 'meal'::text, r.name, count(*)::int from public.meal_swaps s join public.recipes r on r.slug = s.from_slug
    where s.from_slug <> s.to_slug
    group by r.name order by count(*) desc, r.name limit p_limit);
$$;
-- create or replace keeps the existing grants (service role only); stated again so this file stands on its own.
revoke all on function public.top_swaps(int) from public, anon, authenticated;
grant execute on function public.top_swaps(int) to service_role;
