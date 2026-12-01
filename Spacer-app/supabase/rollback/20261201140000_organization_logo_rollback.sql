-- Undo 20261201140000_organization_logo: storage rules back to avatars/ and
-- announcements/ only, and the logo column gone. Logo files already uploaded
-- stay in general-media under logos/ (no one can read them afterwards); delete
-- them from the Storage page if wanted.

alter policy "general_media_select" on storage.objects
  using (
    bucket_id = 'general-media' and (
      (split_part(name, '/', 1) = 'avatars' and exists (
        select 1 from public.users u
        where u.id = storage_path_uuid(objects.name, 2)
          and (u.id = auth.uid() or u.organization_id = current_org_id())))
      or (split_part(name, '/', 1) = 'announcements' and storage_path_uuid(name, 2) = current_org_id())
    )
  );

alter policy "general_media_insert" on storage.objects
  with check (
    bucket_id = 'general-media' and (
      (split_part(name, '/', 1) = 'avatars' and storage_path_uuid(name, 2) = auth.uid())
      or (split_part(name, '/', 1) = 'announcements' and storage_path_uuid(name, 2) = current_org_id() and has_permission('announcement.manage'))
    )
  );

alter policy "general_media_delete" on storage.objects
  using (
    bucket_id = 'general-media' and (
      (split_part(name, '/', 1) = 'avatars' and storage_path_uuid(name, 2) = auth.uid())
      or (split_part(name, '/', 1) = 'announcements' and storage_path_uuid(name, 2) = current_org_id() and has_permission('announcement.manage'))
    )
  );

revoke update (logo_path) on public.organizations from authenticated;

alter table public.organizations
  drop constraint if exists organizations_logo_path_own_folder,
  drop column if exists logo_path;
