-- The logo path must be exactly logos/<this organization's id>/<one file name>.
-- Rollback: supabase/rollback/20261201150000_organization_logo_path_check_rollback.sql
--
-- 20261201140000_organization_logo checked the folder with storage_path_uuid(),
-- which gives null (and so lets the check pass) when that part isn't an id,
-- and it allowed deeper paths and "..". Only people who may rename the
-- workspace can set the path and the storage rules still decide what's
-- readable, so nothing leaked; this makes the check say what it means.
-- The app's paths (logos/<org>/<time>-<name of letters, digits, . _ ->) fit.

alter table public.organizations
  drop constraint if exists organizations_logo_path_own_folder,
  add constraint organizations_logo_path_own_folder check (
    logo_path is null
    or (logo_path ~ ('^logos/' || id::text || '/[A-Za-z0-9._-]{1,100}$')
        and logo_path !~ '\.\.')
  );
