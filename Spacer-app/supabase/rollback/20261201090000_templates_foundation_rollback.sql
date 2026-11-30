-- Rollback for 20261201090000_templates_foundation.sql.
-- Removes template workspaces' template link, every template record and the
-- template catalogue. The workspaces themselves stay as ordinary projects with
-- their tasks; records made in them are deleted with this rollback.

drop function if exists public.create_project_from_template(text, text, date, uuid, jsonb, text);

drop trigger if exists tasks_guard_record on public.tasks;
drop function if exists public.tasks_guard_record();
drop index if exists public.tasks_record_id_idx;
alter table public.tasks drop column if exists record_id;

drop table if exists public.template_records cascade;
drop table if exists public.template_record_counters;
drop function if exists public.template_records_before_insert();
drop function if exists public.template_records_before_update();
drop function if exists public.template_records_log_activity();
drop function if exists public.template_record_check(jsonb, public.template_records);
drop function if exists public.workspace_definition(uuid);

drop trigger if exists project_spaces_template_guard on public.project_spaces;
drop function if exists public.project_spaces_template_guard();
alter table public.project_spaces drop constraint if exists project_spaces_template_pair;
alter table public.project_spaces drop constraint if exists project_spaces_template_version_fkey;
alter table public.project_spaces drop column if exists template_version;
alter table public.project_spaces drop column if exists template_id;

alter table public.templates drop constraint if exists templates_current_version_fkey;
drop trigger if exists template_versions_immutable on public.template_versions;
drop table if exists public.template_versions;
drop table if exists public.templates;
drop function if exists public.template_versions_immutable();
