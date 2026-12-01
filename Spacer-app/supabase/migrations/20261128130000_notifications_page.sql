-- The Notifications page (design doc "Project Creation & Cross-Department
-- Workflow", screen 08): read state per account, and deadline notices.
-- Rollback: supabase/rollback/20261128130000_notifications_page_rollback.sql
--
-- * Read state lives in notifications.read_at (it was kept per browser), so
--   "Mark all as read" on one device counts everywhere. People may change
--   read_at on their own notifications and nothing else (the existing
--   notifications_update policy limits the rows; the column grant limits the
--   column). Rows are still only written by notify_user().
-- * Notices older than 7 days are marked read once, so nobody opens the page
--   to months of "unread" (read state used to be in the browser only).
-- * New type deadline_changed: a task's assignee hears when someone else moves
--   its due date, and a department's lead when someone else moves the
--   department's due date on a project.

-- ─── 1. Read state ──────────────────────────────────────────────────────────
revoke insert, update, delete, truncate on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

update public.notifications
set read_at = now()
where read_at is null and created_at < now() - interval '7 days';

-- The page lists a person's notifications newest first
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

-- ─── 2. Deadline notices ────────────────────────────────────────────────────
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('assignment', 'mention', 'status_change', 'project_added',
                  'task_blocked', 'task_unblocked', 'department_nudge',
                  'meeting_invite', 'comment', 'department_invite', 'department_invite_reply',
                  'department_holdup', 'deadline_changed'));

create or replace function public.tasks_deadline_notify()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_actor text;
begin
  -- Not your own change, not a finished task, and not when the task was just
  -- handed to you (the assignment notice covers that)
  if new.assignee_id is null or new.assignee_id = auth.uid() or new.status = 'done'
     or new.assignee_id is distinct from old.assignee_id then
    return new;
  end if;
  select name into v_actor from users where id = auth.uid();
  perform notify_user(new.assignee_id, 'deadline_changed', 'task', new.id,
    coalesce(v_actor, 'Someone') || case
      when new.due_date is null then ' removed the due date of "' || new.title || '"'
      else ' moved "' || new.title || '" to ' || to_char(new.due_date, 'FMDD Mon YYYY')
    end);
  return new;
end;
$$;

revoke execute on function public.tasks_deadline_notify() from public, anon, authenticated;

drop trigger if exists tasks_deadline_notify_trigger on public.tasks;
create trigger tasks_deadline_notify_trigger
  after update of due_date on public.tasks
  for each row when (new.due_date is distinct from old.due_date)
  execute function public.tasks_deadline_notify();

create or replace function public.project_departments_deadline_notify()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_actor text;
  v_department text;
  v_project text;
begin
  -- An invited department's date is only a proposal until it accepts
  if new.lead_id is null or new.lead_id = auth.uid() or new.status = 'invited' then
    return new;
  end if;
  select name into v_actor from users where id = auth.uid();
  select name into v_department from team_spaces where id = new.team_space_id;
  select name into v_project from project_spaces where id = new.project_id;
  perform notify_user(new.lead_id, 'deadline_changed', 'project', new.project_id,
    coalesce(v_actor, 'Someone') || case
      when new.due_date is null then ' removed ' || coalesce(v_department, 'your department') || '''s due date on "'
        || coalesce(v_project, 'a project') || '"'
      else ' moved ' || coalesce(v_department, 'your department') || '''s due date on "'
        || coalesce(v_project, 'a project') || '" to ' || to_char(new.due_date, 'FMDD Mon YYYY')
    end);
  return new;
end;
$$;

revoke execute on function public.project_departments_deadline_notify() from public, anon, authenticated;

drop trigger if exists project_departments_deadline_notify_trigger on public.project_departments;
create trigger project_departments_deadline_notify_trigger
  after update of due_date on public.project_departments
  for each row when (new.due_date is distinct from old.due_date)
  execute function public.project_departments_deadline_notify();
