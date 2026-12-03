-- Undoes 20261203090000_department_pending_invites.sql: drops the two
-- functions. Invites already taken back stay taken back (deleted invites
-- rows, removed memberships, invitations marked revoked).
drop function if exists public.revoke_department_invite(uuid, text, uuid);
drop function if exists public.department_pending_invites(uuid);
