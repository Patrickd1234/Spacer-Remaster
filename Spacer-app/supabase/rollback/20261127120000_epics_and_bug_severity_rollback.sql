-- Undo 20261127120000_epics_and_bug_severity.sql.
-- This forgets which epic each task was in and every bug's severity.
drop trigger if exists tasks_clear_severity on public.tasks;
drop function if exists public.tasks_clear_severity();
alter table public.tasks drop constraint if exists tasks_severity_check;
alter table public.tasks drop column if exists severity;

drop trigger if exists tasks_epic_rules on public.tasks;
drop function if exists public.tasks_epic_rules();
drop index if exists public.tasks_epic_id_idx;
alter table public.tasks drop column if exists epic_id;
