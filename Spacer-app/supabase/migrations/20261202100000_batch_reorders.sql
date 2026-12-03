-- Reorders in one request instead of one per row (N+1).
-- Rollback: supabase/rollback/20261202100000_batch_reorders_rollback.sql
--
-- 1. set_backlog_ranks(ranks): the Sprint tab's backlog order; each task gets
--    its own backlog_rank (sprints/sprintData.js setBacklogRanks).
-- 2. reorder_project_columns(project, column ids): a board's column order;
--    position = place in the list (projectColumns.js saveColumnOrder).
--
-- Both run as the caller (security invoker), so the existing rules decide:
-- tasks_update / project_columns update policies and the two-factor rule.
-- A row the caller may not change is skipped, not an error; each returns the
-- ids it changed, so the app can tell which went through. Nothing else changes.

-- ─── 1. Backlog ranks ───────────────────────────────────────────────────────
-- p_ranks: [{ "id": "<task uuid>", "backlog_rank": 1.5 }, …]
create or replace function public.set_backlog_ranks(p_ranks jsonb)
returns setof uuid
language sql
security invoker
set search_path to 'public'
as $$
  update public.tasks t
     set backlog_rank = (r.item ->> 'backlog_rank')::double precision
    from jsonb_array_elements(coalesce(p_ranks, '[]'::jsonb)) as r(item)
   where t.id = (r.item ->> 'id')::uuid
  returning t.id;
$$;

revoke execute on function public.set_backlog_ranks(jsonb) from public, anon;
grant execute on function public.set_backlog_ranks(jsonb) to authenticated;

-- ─── 2. Board column order ──────────────────────────────────────────────────
-- p_column_ids in their new order; only columns of p_project_id move
create or replace function public.reorder_project_columns(p_project_id uuid, p_column_ids uuid[])
returns setof uuid
language sql
security invoker
set search_path to 'public'
as $$
  update public.project_columns c
     set position = (o.place - 1)::integer
    from unnest(coalesce(p_column_ids, '{}'::uuid[])) with ordinality as o(id, place)
   where c.id = o.id
     and c.project_id = p_project_id
  returning c.id;
$$;

revoke execute on function public.reorder_project_columns(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_project_columns(uuid, uuid[]) to authenticated;
