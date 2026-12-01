-- Undo 20261127100001_drop_time_entries.sql: recreate an empty time_entries
-- table with its original rules (entries deleted by the migration don't come back).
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

drop policy if exists time_entries_insert on public.time_entries;
create policy time_entries_insert on public.time_entries as permissive for insert to authenticated
  with check (user_id = auth.uid() and can_edit_task(task_id));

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
