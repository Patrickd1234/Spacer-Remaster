-- Dates people type can't be before the year 2000.
--
-- A date field updates as each part is typed, so typing the year 2026 passes
-- through 0002, 0020 and 0202. Fields that saved on every change stored one of
-- those: Human Resources' part of "nightfall" was due on 27 Nov 0002 (and
-- Development's was, until someone changed it). The app now waits for a whole
-- date between 2000 and 2099; these checks stop a short year from reaching the
-- database by any other way. There's no upper limit here: a far-off date is
-- unusual but not a typing accident.

-- 1. The date that was typed short, as it was meant (27 Nov 2026)
update public.project_departments
   set due_date = date '2026-11-27'
 where project_id = 'c9d53ba6-f6c7-48f8-8114-251ca21da5cc'
   and team_space_id = '7d4bbb56-2949-4f01-a36c-e4dc7ad3fcb4'
   and due_date = date '0002-11-27';

-- 2. No date before 2000 in the dates people type
alter table public.tasks
  drop constraint if exists tasks_due_date_from_2000,
  add constraint tasks_due_date_from_2000 check (due_date is null or due_date >= date '2000-01-01');

alter table public.project_spaces
  drop constraint if exists project_spaces_due_date_from_2000,
  add constraint project_spaces_due_date_from_2000 check (due_date is null or due_date >= date '2000-01-01');

alter table public.project_departments
  drop constraint if exists project_departments_due_date_from_2000,
  add constraint project_departments_due_date_from_2000 check (due_date is null or due_date >= date '2000-01-01');

alter table public.sprints
  drop constraint if exists sprints_dates_from_2000,
  add constraint sprints_dates_from_2000 check (starts_on >= date '2000-01-01' and ends_on >= date '2000-01-01');

alter table public.milestones
  drop constraint if exists milestones_target_date_from_2000,
  add constraint milestones_target_date_from_2000 check (target_date is null or target_date >= date '2000-01-01');

alter table public.calendar_events
  drop constraint if exists calendar_events_event_date_from_2000,
  add constraint calendar_events_event_date_from_2000 check (event_date is null or event_date >= date '2000-01-01');

alter table public.users
  drop constraint if exists users_away_dates_from_2000,
  add constraint users_away_dates_from_2000 check (
    (away_from is null or away_from >= date '2000-01-01')
    and (away_back_on is null or away_back_on >= date '2000-01-01')
  );
