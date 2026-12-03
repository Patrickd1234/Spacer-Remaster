-- Undo 20261127090001_phase1_quick_wins.sql.
-- This DELETES every label, every label on a task and all logged time, and
-- every task's type and backlog order. Export them first if they matter.
drop table if exists public.time_entries;
drop table if exists public.task_labels;
drop table if exists public.labels;
drop function if exists public.can_edit_task(uuid);
alter table public.tasks drop constraint if exists tasks_type_check;
alter table public.tasks drop column if exists backlog_rank;
alter table public.tasks drop column if exists type;
