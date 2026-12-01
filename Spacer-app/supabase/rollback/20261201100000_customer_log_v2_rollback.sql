-- Rollback for 20261201100000_customer_log_v2.sql.
-- Version 2 stays in template_versions (versions can't be deleted); the
-- catalogue points back to version 1 for new workspaces. Workspaces already on
-- version 2 keep it. Reminders and completion notes on tasks are dropped.

drop function if exists public.create_record_with_follow_up(uuid, text, jsonb, jsonb);

update public.templates set current_version = 1 where key = 'marketing.customer_log';

alter table public.tasks drop constraint if exists tasks_completion_note_length;
alter table public.tasks drop constraint if exists tasks_remind_at_sane;
alter table public.tasks drop column if exists completion_note;
alter table public.tasks drop column if exists remind_at;
