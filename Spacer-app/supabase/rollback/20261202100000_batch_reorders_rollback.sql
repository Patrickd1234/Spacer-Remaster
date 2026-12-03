-- Undoes 20261202100000_batch_reorders.sql. The app falls back to one request
-- per row when these functions are missing, so nothing breaks.
drop function if exists public.set_backlog_ranks(jsonb);
drop function if exists public.reorder_project_columns(uuid, uuid[]);
