-- Rollback for 20261201110000_campaign_planner.sql.
-- The Campaign Planner goes back to "planned" (its version 1 stays: versions
-- can't be deleted; workspaces made from it keep working only while this
-- migration is in). Activities lose their type and channel. The record check
-- and the task guard go back to their 20261201090000 versions: re-run those
-- two functions from that migration after this file.

update public.templates set state = 'planned', current_version = null where key = 'marketing.campaign_planner';

drop trigger if exists tasks_guard_record on public.tasks;
alter table public.tasks drop constraint if exists tasks_template_fields_object;
alter table public.tasks drop column if exists template_fields;
create trigger tasks_guard_record
  before insert or update of record_id, project_id on public.tasks
  for each row execute function public.tasks_guard_record();
