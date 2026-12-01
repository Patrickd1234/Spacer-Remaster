-- The organization's logo, shown at the top of the sidebar instead of its
-- initial. Rollback: supabase/rollback/20261201140000_organization_logo_rollback.sql
--
-- The image lives in the private general-media bucket under
-- logos/<organization id>/<file>, like profile photos and announcement covers
-- (jpeg, png, webp or gif, at most 5 MB; no SVG, so no scripts). Everyone in
-- the organization can see it; whoever may rename the workspace
-- (organization.update) can upload, change or remove it.

-- 1. Where the logo is; it must sit in this organization's own folder
--    (tightened by 20261201150000_organization_logo_path_check)
alter table public.organizations
  add column if not exists logo_path text;

alter table public.organizations
  drop constraint if exists organizations_logo_path_own_folder,
  add constraint organizations_logo_path_own_folder check (
    logo_path is null
    or (split_part(logo_path, '/', 1) = 'logos'
        and storage_path_uuid(logo_path, 2) = id
        and char_length(logo_path) <= 200)
  );

-- Same rule as the name: organizations_update_admin (organization.update)
grant update (logo_path) on public.organizations to authenticated;

-- 2. Storage: the existing avatars/ and announcements/ rules, plus logos/
alter policy "general_media_select" on storage.objects
  using (
    bucket_id = 'general-media' and (
      (split_part(name, '/', 1) = 'avatars' and exists (
        select 1 from public.users u
        where u.id = storage_path_uuid(objects.name, 2)
          and (u.id = auth.uid() or u.organization_id = current_org_id())))
      or (split_part(name, '/', 1) = 'announcements' and storage_path_uuid(name, 2) = current_org_id())
      or (split_part(name, '/', 1) = 'logos' and storage_path_uuid(name, 2) = current_org_id())
    )
  );

alter policy "general_media_insert" on storage.objects
  with check (
    bucket_id = 'general-media' and (
      (split_part(name, '/', 1) = 'avatars' and storage_path_uuid(name, 2) = auth.uid())
      or (split_part(name, '/', 1) = 'announcements' and storage_path_uuid(name, 2) = current_org_id() and has_permission('announcement.manage'))
      or (split_part(name, '/', 1) = 'logos' and storage_path_uuid(name, 2) = current_org_id() and has_permission('organization.update'))
    )
  );

alter policy "general_media_delete" on storage.objects
  using (
    bucket_id = 'general-media' and (
      (split_part(name, '/', 1) = 'avatars' and storage_path_uuid(name, 2) = auth.uid())
      or (split_part(name, '/', 1) = 'announcements' and storage_path_uuid(name, 2) = current_org_id() and has_permission('announcement.manage'))
      or (split_part(name, '/', 1) = 'logos' and storage_path_uuid(name, 2) = current_org_id() and has_permission('organization.update'))
    )
  );
