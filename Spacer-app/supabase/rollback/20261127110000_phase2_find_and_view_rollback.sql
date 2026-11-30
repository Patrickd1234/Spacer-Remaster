-- Undo 20261127110000_phase2_find_and_view.sql.
-- This DELETES every saved view and every link between tasks.
drop table if exists public.task_links;
drop table if exists public.saved_views;

-- Backlog reordering is logged to Recent Activity again (as before the fix)
create or replace function public.tasks_log_activity()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_quiet text[] := array['sprint_id', 'story_points', 'completed_at', 'updated_at', 'search_vector'];
begin
  if tg_op = 'INSERT' then
    insert into activity_log (entity_type, entity_id, actor_id, action, prior_state, new_state)
    values ('task', new.id, auth.uid(), 'created', null, to_jsonb(new));
  elsif tg_op = 'UPDATE' and (to_jsonb(new) - v_quiet) is distinct from (to_jsonb(old) - v_quiet) then
    insert into activity_log (entity_type, entity_id, actor_id, action, prior_state, new_state)
    values ('task', new.id, auth.uid(), 'updated', to_jsonb(old), to_jsonb(new));
  end if;
  return new;
end;
$$;
