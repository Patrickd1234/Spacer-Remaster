-- Rollback for 20261130090000_sane_dates. Drops the checks; the corrected
-- date (Human Resources on nightfall, 27 Nov 2026) is kept, as the old value
-- was a typing accident.
alter table public.tasks drop constraint if exists tasks_due_date_from_2000;
alter table public.project_spaces drop constraint if exists project_spaces_due_date_from_2000;
alter table public.project_departments drop constraint if exists project_departments_due_date_from_2000;
alter table public.sprints drop constraint if exists sprints_dates_from_2000;
alter table public.milestones drop constraint if exists milestones_target_date_from_2000;
alter table public.calendar_events drop constraint if exists calendar_events_event_date_from_2000;
alter table public.users drop constraint if exists users_away_dates_from_2000;
