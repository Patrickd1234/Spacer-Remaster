-- Rollback for 20261201120000_campaign_files.sql.
-- Campaign files stay as ordinary project files (the stored files are kept);
-- they lose their record, folder and uploader links, and folders are dropped.

drop policy if exists project_files_update on public.project_files;
drop trigger if exists project_files_guard_record on public.project_files;
drop function if exists public.project_files_guard_record();
drop index if exists public.project_files_record_idx;
alter table public.project_files drop column if exists folder_id;
alter table public.project_files drop column if exists uploaded_by_id;
alter table public.project_files drop column if exists record_id;

drop table if exists public.record_file_folders;
drop function if exists public.record_file_folders_guard();
