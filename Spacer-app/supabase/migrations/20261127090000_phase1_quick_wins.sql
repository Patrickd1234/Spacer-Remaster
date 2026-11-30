-- Roadmap phase 1 ("Quick wins"): work item types, labels, backlog order and
-- time tracking.
-- Rollback: supabase/rollback/20261127090000_phase1_quick_wins_rollback.sql
--
-- 1. tasks.type: task, bug, story or epic (every existing task stays a task)
-- 2. tasks.backlog_rank: the order of the Sprint tab's backlog
-- 3. labels: coloured tags, shared across the organization
-- 4. task_labels: which labels a task has
-- 5. time_entries: time people log against a task
--
-- Who may do what follows the tasks table: seeing a task lets you see its
-- labels and logged time; being able to edit a task (tasks_update) lets you
-- label it and log your own time on it. Every new table also gets the two-
-- factor rule (mfa_required), like the rest (20261018090000_enforce_mfa.sql).

-- ─── 1. Work item types ─────────────────────────────────────────────────────
alter table public.tasks
  add column if not exists type text not null default 'task';

alter table public.tasks drop constraint if exists tasks_type_check;
alter table public.tasks
  add constraint tasks_type_check check (type in ('task', 'bug', 'story', 'epic'));

-- ─── 2. Backlog order ───────────────────────────────────────────────────────
-- Lower comes first. Unranked tasks (null) follow the ranked ones, newest first.
-- A fraction, so a task can move between two others without renumbering the rest.
alter table public.tasks
  add column if not exists backlog_rank double precision;

-- Whether the signed-in person may edit this task (the tasks_update rule)
create or replace function public.can_edit_task(p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from tasks t
    where t.id = p_task_id
      and t.organization_id = current_org_id()
      and (t.project_id is null or can_edit_project(t.project_id))
  );
$$;

revoke execute on function public.can_edit_task(uuid) from public, anon;
grant execute on function public.can_edit_task(uuid) to authenticated;

-- ─── 3. Labels ──────────────────────────────────────────────────────────────
create table if not exists public.labels (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null check (color in ('slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink')),
  created_by uuid default auth.uid() references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- One "Frontend" per organization, whatever the capitals
create unique index if not exists labels_org_name_key
  on public.labels (organization_id, lower(btrim(name)));

alter table public.labels enable row level security;

drop policy if exists labels_select on public.labels;
create policy labels_select on public.labels as permissive for select to authenticated
  using (organization_id = current_org_id());

drop policy if exists labels_insert on public.labels;
create policy labels_insert on public.labels as permissive for insert to authenticated
  with check (organization_id = current_org_id() and created_by = auth.uid());

-- Renaming or deleting a label changes it on every task, so only its creator
-- or someone who manages the organization's settings may
drop policy if exists labels_update on public.labels;
create policy labels_update on public.labels as permissive for update to authenticated
  using (organization_id = current_org_id()
         and (created_by = auth.uid() or has_org_permission('organization.update', organization_id)))
  with check (organization_id = current_org_id());

drop policy if exists labels_delete on public.labels;
create policy labels_delete on public.labels as permissive for delete to authenticated
  using (organization_id = current_org_id()
         and (created_by = auth.uid() or has_org_permission('organization.update', organization_id)));

drop policy if exists mfa_required on public.labels;
create policy mfa_required on public.labels as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

-- ─── 4. Labels on tasks ─────────────────────────────────────────────────────
create table if not exists public.task_labels (
  task_id uuid not null references public.tasks(id) on delete cascade,
  label_id uuid not null references public.labels(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, label_id)
);

create index if not exists task_labels_label_id_idx on public.task_labels (label_id);

alter table public.task_labels enable row level security;

-- Visible when the task is (the subquery runs under the tasks policies)
drop policy if exists task_labels_select on public.task_labels;
create policy task_labels_select on public.task_labels as permissive for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_labels.task_id));

-- The label must belong to the task's organization
drop policy if exists task_labels_insert on public.task_labels;
create policy task_labels_insert on public.task_labels as permissive for insert to authenticated
  with check (
    can_edit_task(task_id)
    and exists (
      select 1 from public.labels l
      join public.tasks t on t.id = task_labels.task_id
      where l.id = task_labels.label_id and l.organization_id = t.organization_id
    )
  );

drop policy if exists task_labels_delete on public.task_labels;
create policy task_labels_delete on public.task_labels as permissive for delete to authenticated
  using (can_edit_task(task_id));

drop policy if exists mfa_required on public.task_labels;
create policy mfa_required on public.task_labels as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

-- ─── 5. Time tracking ───────────────────────────────────────────────────────
create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  minutes integer not null check (minutes between 1 and 1440),
  spent_on date not null default current_date,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists time_entries_task_id_idx on public.time_entries (task_id);

alter table public.time_entries enable row level security;

drop policy if exists time_entries_select on public.time_entries;
create policy time_entries_select on public.time_entries as permissive for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = time_entries.task_id));

-- People log their own time, on tasks they can edit
drop policy if exists time_entries_insert on public.time_entries;
create policy time_entries_insert on public.time_entries as permissive for insert to authenticated
  with check (user_id = auth.uid() and can_edit_task(task_id));

-- Your own entries, or any entry on a project you manage
drop policy if exists time_entries_delete on public.time_entries;
create policy time_entries_delete on public.time_entries as permissive for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.tasks t
      where t.id = time_entries.task_id and t.project_id is not null and can_manage_project(t.project_id)
    )
  );

drop policy if exists mfa_required on public.time_entries;
create policy mfa_required on public.time_entries as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
