-- Roadmap phase 2 ("Find and view"): saved views and links between tasks,
-- plus a fix for phase 1's backlog order.
-- Rollback: supabase/rollback/20261127110000_phase2_find_and_view_rollback.sql
--
-- 1. Reordering the backlog no longer writes "task updated" to Recent Activity
-- 2. saved_views: a project's filters, layout and sort, saved by name.
--    Private to the person who saved it, or shared with the project by a
--    project manager.
-- 3. task_links: "blocks", "relates to" and "duplicates" between two tasks.
--    The existing "blocked by another department" link (tasks.blocked_by_task_id)
--    is unchanged.
-- Every new table gets the two-factor rule (mfa_required), like the rest.

-- ─── 1. Quiet backlog order ────────────────────────────────────────────────
-- Same as 20261031090000_sprints.sql, with backlog_rank added to the columns
-- whose changes aren't logged (moving a task in the backlog isn't news).
create or replace function public.tasks_log_activity()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_quiet text[] := array['sprint_id', 'story_points', 'completed_at', 'updated_at', 'search_vector', 'backlog_rank'];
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

-- ─── 2. Saved views ────────────────────────────────────────────────────────
create table if not exists public.saved_views (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.project_spaces(id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- { filters: {...}, view: "board" | "list", sort: "-due" }, kept small
  settings jsonb not null default '{}'::jsonb
    check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 2048),
  is_shared boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists saved_views_project_id_idx on public.saved_views (project_id);

alter table public.saved_views enable row level security;

drop policy if exists saved_views_select on public.saved_views;
create policy saved_views_select on public.saved_views as permissive for select to authenticated
  using (has_project_access(project_id) and (owner_id = auth.uid() or is_shared));

-- Anyone on the project saves views for themselves; sharing one with the
-- whole project is for project managers
drop policy if exists saved_views_insert on public.saved_views;
create policy saved_views_insert on public.saved_views as permissive for insert to authenticated
  with check (
    owner_id = auth.uid()
    and has_project_access(project_id)
    and (not is_shared or can_manage_project(project_id))
  );

drop policy if exists saved_views_update on public.saved_views;
create policy saved_views_update on public.saved_views as permissive for update to authenticated
  using (owner_id = auth.uid() or (is_shared and can_manage_project(project_id)))
  with check (
    has_project_access(project_id)
    and (owner_id = auth.uid() or is_shared)
    and (not is_shared or can_manage_project(project_id))
  );

drop policy if exists saved_views_delete on public.saved_views;
create policy saved_views_delete on public.saved_views as permissive for delete to authenticated
  using (owner_id = auth.uid() or (is_shared and can_manage_project(project_id)));

drop policy if exists mfa_required on public.saved_views;
create policy mfa_required on public.saved_views as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

-- ─── 3. Links between tasks ────────────────────────────────────────────────
create table if not exists public.task_links (
  id uuid primary key default gen_random_uuid(),
  from_task_id uuid not null references public.tasks(id) on delete cascade,
  to_task_id uuid not null references public.tasks(id) on delete cascade,
  kind text not null check (kind in ('blocks', 'relates', 'duplicates')),
  created_by uuid default auth.uid() references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_task_id <> to_task_id)
);

-- One link of a kind between two tasks, whichever way round (so A blocks B
-- and B blocks A can't both exist)
create unique index if not exists task_links_pair_kind_key
  on public.task_links (least(from_task_id, to_task_id), greatest(from_task_id, to_task_id), kind);
create index if not exists task_links_to_task_id_idx on public.task_links (to_task_id);

alter table public.task_links enable row level security;

-- Visible when both tasks are (the subqueries run under the tasks policies)
drop policy if exists task_links_select on public.task_links;
create policy task_links_select on public.task_links as permissive for select to authenticated
  using (
    exists (select 1 from public.tasks t where t.id = task_links.from_task_id)
    and exists (select 1 from public.tasks t where t.id = task_links.to_task_id)
  );

-- From a task you can edit, to a task you can see in the same organization
drop policy if exists task_links_insert on public.task_links;
create policy task_links_insert on public.task_links as permissive for insert to authenticated
  with check (
    created_by = auth.uid()
    and can_edit_task(from_task_id)
    and exists (
      select 1 from public.tasks a
      join public.tasks b on b.organization_id = a.organization_id
      where a.id = task_links.from_task_id and b.id = task_links.to_task_id
    )
  );

drop policy if exists task_links_delete on public.task_links;
create policy task_links_delete on public.task_links as permissive for delete to authenticated
  using (can_edit_task(from_task_id) or can_edit_task(to_task_id));

drop policy if exists mfa_required on public.task_links;
create policy mfa_required on public.task_links as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
