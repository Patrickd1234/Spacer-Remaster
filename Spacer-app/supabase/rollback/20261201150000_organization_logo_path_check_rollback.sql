-- Undo 20261201150000_organization_logo_path_check: back to the first check
alter table public.organizations
  drop constraint if exists organizations_logo_path_own_folder,
  add constraint organizations_logo_path_own_folder check (
    logo_path is null
    or (split_part(logo_path, '/', 1) = 'logos'
        and storage_path_uuid(logo_path, 2) = id
        and char_length(logo_path) <= 200)
  );
