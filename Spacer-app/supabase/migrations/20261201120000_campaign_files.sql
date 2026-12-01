-- Department templates, milestone T3b: a campaign's files (docs/TEMPLATES.md).
-- Rollback: supabase/rollback/20261201120000_campaign_files_rollback.sql
--
-- The user's limits (1 Dec 2026): files up to 25 MB, folders one level deep.
-- Campaign files are ordinary project files (table project_files, private
-- bucket project-files, whose rules already limit them to the workspace's
-- people) that also name their record and, optionally, a folder:
--   1. record_file_folders: a record's folders (one level: a folder holds
--      files, never folders); a folder is deleted only once it's empty
--   2. project_files.record_id, folder_id, uploaded_by_id
--   3. project_files_guard_record(): a record's file sits in the record's own
--      workspace folder of the bucket, is at most 25 MB, and its folder is
--      the record's; afterwards only its name and folder may change
--   4. project_files_update: the workspace's editors may move and rename
--      (there was no update rule before, so nothing could change)
-- A campaign's cover image is checked by template_record_check() (migration
-- 20261201110000), not here.

-- ─── 1. Folders ─────────────────────────────────────────────────────────────
create table if not exists public.record_file_folders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.project_spaces(id) on delete cascade,
  record_id uuid not null references public.template_records(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists record_file_folders_name_idx on public.record_file_folders (record_id, lower(btrim(name)));

create or replace function public.record_file_folders_guard()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and (new.project_id <> old.project_id or new.record_id <> old.record_id) then
    raise exception 'A folder stays with its record.' using errcode = '42501';
  end if;
  if not exists (select 1 from template_records r where r.id = new.record_id and r.project_id = new.project_id and r.archived_at is null) then
    raise exception 'A folder belongs to an open record of this workspace.' using errcode = '23514';
  end if;
  new.name := btrim(new.name);
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function public.record_file_folders_guard() from public, anon, authenticated;

drop trigger if exists record_file_folders_guard on public.record_file_folders;
create trigger record_file_folders_guard
  before insert or update on public.record_file_folders
  for each row execute function public.record_file_folders_guard();

alter table public.record_file_folders enable row level security;
revoke all on public.record_file_folders from anon, authenticated;
grant select, insert, update, delete on public.record_file_folders to authenticated;

drop policy if exists record_file_folders_select on public.record_file_folders;
create policy record_file_folders_select on public.record_file_folders
  for select to authenticated using (has_project_access(project_id));
drop policy if exists record_file_folders_insert on public.record_file_folders;
create policy record_file_folders_insert on public.record_file_folders
  for insert to authenticated with check (can_edit_project(project_id));
drop policy if exists record_file_folders_update on public.record_file_folders;
create policy record_file_folders_update on public.record_file_folders
  for update to authenticated using (can_edit_project(project_id)) with check (can_edit_project(project_id));
drop policy if exists record_file_folders_delete on public.record_file_folders;
create policy record_file_folders_delete on public.record_file_folders
  for delete to authenticated using (can_edit_project(project_id));

-- ─── 2. A file's record, folder and uploader ────────────────────────────────
alter table public.project_files add column if not exists record_id uuid references public.template_records(id) on delete cascade;
-- A folder with files in it can't be deleted (restrict): empty it first
alter table public.project_files add column if not exists folder_id uuid references public.record_file_folders(id) on delete restrict;
alter table public.project_files add column if not exists uploaded_by_id uuid references public.users(id) on delete set null;
create index if not exists project_files_record_idx on public.project_files (record_id) where record_id is not null;

-- ─── 3. Where a record's file may sit ───────────────────────────────────────
create or replace function public.project_files_guard_record()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.id <> old.id or new.project_id is distinct from old.project_id or new.path <> old.path
       or new.record_id is distinct from old.record_id or new.size is distinct from old.size
       or new.type is distinct from old.type or new.uploaded_by_id is distinct from old.uploaded_by_id
       or new.task_id is distinct from old.task_id then
      raise exception 'Only a file''s name and folder can be changed.' using errcode = '42501';
    end if;
  else
    new.uploaded_by_id := auth.uid();
  end if;

  if new.record_id is null then
    if new.folder_id is not null then
      raise exception 'Only a record''s files go in folders.' using errcode = '23514';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not exists (select 1 from template_records r where r.id = new.record_id and r.project_id = new.project_id and r.archived_at is null) then
      raise exception 'Files can only be added to an open record of this workspace.' using errcode = '23514';
    end if;
    if new.size is null or new.size <= 0 or new.size > 25 * 1024 * 1024 then
      raise exception 'Files can be at most 25 MB.' using errcode = '23514';
    end if;
    if new.path not like new.project_id::text || '/files/' || new.record_id::text || '/%' then
      raise exception 'A record''s file is stored in the record''s own folder.' using errcode = '23514';
    end if;
  end if;
  if char_length(btrim(new.name)) not between 1 and 200 then
    raise exception 'A file name is 1 to 200 characters.' using errcode = '22023';
  end if;
  if new.folder_id is not null and not exists (
    select 1 from record_file_folders f where f.id = new.folder_id and f.record_id = new.record_id
  ) then
    raise exception 'That folder belongs to another record.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.project_files_guard_record() from public, anon, authenticated;

drop trigger if exists project_files_guard_record on public.project_files;
create trigger project_files_guard_record
  before insert or update on public.project_files
  for each row execute function public.project_files_guard_record();

-- ─── 4. Moving and renaming ─────────────────────────────────────────────────
drop policy if exists project_files_update on public.project_files;
create policy project_files_update on public.project_files
  for update to authenticated
  using (can_edit_project(project_id))
  with check (can_edit_project(project_id));
grant update on public.project_files to authenticated;
