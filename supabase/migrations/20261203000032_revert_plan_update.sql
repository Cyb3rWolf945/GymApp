-- "Go back" after "Update my plan": the update is a new pair of plan jobs and the app already uses the newest job that is not
-- `reverted` (weekly adaptation, E-54, works the same way), so the old plan is still there and going back only has to mark the
-- new jobs. Only the caller's own finished plan jobs, only jobs that have an older finished plan of the same kind to go back
-- to (the user is never left without a plan), and only jobs nobody decided on yet.

create function public.revert_plan_update(p_job_ids uuid[])
returns int language sql volatile security definer set search_path = public as $$
  with u as (
    update public.generation_jobs j
       set adapt_state = 'reverted'
     where j.id = any (p_job_ids)
       and j.user_id = auth.uid()
       and j.status = 'done'
       and j.kind in ('workout_plan', 'nutrition_plan')
       and j.source = 'user'
       and j.adapt_state is null
       and exists (
         select 1 from public.generation_jobs older
          where older.user_id = j.user_id and older.kind = j.kind and older.status = 'done'
            and older.created_at < j.created_at and older.adapt_state is distinct from 'reverted'
       )
    returning 1
  ) select count(*)::int from u;
$$;
revoke all on function public.revert_plan_update(uuid[]) from public, anon;
grant execute on function public.revert_plan_update(uuid[]) to authenticated, service_role;
