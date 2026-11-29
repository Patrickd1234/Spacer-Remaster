-- Rollback of 20261128130000_notifications_page.sql
-- The one-off "older than 7 days is read" backfill isn't undone: which rows it
-- touched isn't recorded, and unread is what the app showed per browser anyway.

drop trigger if exists project_departments_deadline_notify_trigger on public.project_departments;
drop function if exists public.project_departments_deadline_notify();
drop trigger if exists tasks_deadline_notify_trigger on public.tasks;
drop function if exists public.tasks_deadline_notify();

delete from public.notifications where type = 'deadline_changed';
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('assignment', 'mention', 'status_change', 'project_added',
                  'task_blocked', 'task_unblocked', 'department_nudge',
                  'meeting_invite', 'comment', 'department_invite', 'department_invite_reply',
                  'department_holdup'));

drop index if exists public.notifications_user_created_idx;

-- Supabase's default table grants
grant insert, update, delete, truncate on public.notifications to anon, authenticated;
