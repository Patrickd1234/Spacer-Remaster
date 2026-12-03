-- Make work item types mean something (follows 20261127090001_phase1_quick_wins.sql).
-- Rollback: supabase/rollback/20261127120000_epics_and_bug_severity_rollback.sql
--
-- 1. tasks.epic_id: the epic a task belongs to. An epic groups the work of one
--    bigger goal and shows its progress.
-- 2. tasks.severity: how bad a bug is (critical, major, minor, trivial), for
--    bugs only. Priority still says how soon to fix it.
-- Both follow the existing tasks rules: whoever may edit a task may set them.

-- ─── 1. Epics ──────────────────────────────────────────────────────────────
alter table public.tasks
  add column if not exists epic_id uuid references public.tasks(id) on delete set null;

create index if not exists tasks_epic_id_idx on public.tasks (epic_id) where epic_id is not null;

-- An epic link must point at an epic in the same project, and epics don't nest.
-- A task that stops being an epic lets go of its tasks rather than block the change.
create or replace function public.tasks_epic_rules()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_epic record;
begin
  if new.epic_id is not null then
    if new.epic_id = new.id then
      raise exception 'A task can''t be its own epic';
    end if;
    if new.type = 'epic' then
      raise exception 'An epic can''t belong to another epic';
    end if;
    select type, project_id, organization_id into v_epic from tasks where id = new.epic_id;
    if v_epic is null or v_epic.type <> 'epic' then
      raise exception 'That task isn''t an epic';
    end if;
    if v_epic.organization_id <> new.organization_id
       or v_epic.project_id is distinct from new.project_id then
      raise exception 'The epic must be in the same project';
    end if;
  end if;

  if tg_op = 'UPDATE' and old.type = 'epic' and new.type <> 'epic' then
    update tasks set epic_id = null where epic_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_epic_rules on public.tasks;
create trigger tasks_epic_rules
  before insert or update of epic_id, type, project_id on public.tasks
  for each row execute function public.tasks_epic_rules();

-- ─── 2. Bug severity ───────────────────────────────────────────────────────
alter table public.tasks
  add column if not exists severity text;

alter table public.tasks drop constraint if exists tasks_severity_check;
alter table public.tasks
  add constraint tasks_severity_check
  check (severity is null or (type = 'bug' and severity in ('critical', 'major', 'minor', 'trivial')));

-- A task that stops being a bug drops its severity, so the check above holds
create or replace function public.tasks_clear_severity()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.type <> 'bug' then
    new.severity := null;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_clear_severity on public.tasks;
create trigger tasks_clear_severity
  before insert or update of type, severity on public.tasks
  for each row execute function public.tasks_clear_severity();
