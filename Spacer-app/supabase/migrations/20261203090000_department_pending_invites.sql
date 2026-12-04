-- Pending invites on the Team Space page: see who was invited and hasn't
-- joined yet, and take the invite back.
-- Rollback: supabase/rollback/20261203090000_department_pending_invites_rollback.sql
--
-- Someone invited to a department is "pending" in one of two ways:
--   'account'  invite-department-member (the Add member window) made their
--              account and membership at once, but they have never signed in
--              (auth.users.last_sign_in_at is null; opening the invite link
--              signs them in).
--   'invite'   launch-organization / invite-team-post-launch left an
--              unaccepted `invites` row; claim_pending_invites() turns it into
--              a membership at their first sign-in.
--
-- 1. department_pending_invites(team): the list. Needs invitation.view in the
--    department (Department Admin, Organization Admin, Owner; docs/RBAC.md).
-- 2. revoke_department_invite(team, kind, id): takes one back. Needs
--    member.add there (whoever may invite may un-invite).
--      'invite'  -> the invites row is deleted.
--      'account' -> only while they still have never signed in: their
--                   membership goes, the invitations row is marked revoked,
--                   and any invites row for this department is deleted (it
--                   would pull them back in). If that was their last
--                   department they leave the organization too, so the link
--                   in the email opens an account with no access. Taking
--                   back an organization role (Owner, Organization Admin)
--                   also needs member.assign_role.
-- Both are security definer (they read auth.users) and check the caller's
-- permission and two-factor step themselves. Nothing else changes.

-- ─── 1. The list ────────────────────────────────────────────────────────────
create or replace function public.department_pending_invites(p_team_space_id uuid)
returns table (
  kind text,
  id uuid,
  email text,
  name text,
  role text,
  invited_at timestamptz,
  invited_by_name text
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  if auth.uid() is null or not mfa_satisfied() then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if not has_permission('invitation.view', p_team_space_id) then
    raise exception 'You can''t see this department''s invites.' using errcode = '42501';
  end if;

  return query
  -- Account made, never signed in
  select
    'account'::text,
    u.id,
    u.email,
    u.name,
    m.role::text,
    coalesce(inv.created_at, m.created_at),
    inviter.name
  from memberships m
  join users u on u.id = m.user_id
  join auth.users a on a.id = m.user_id
  left join lateral (
    select i.created_at, i.invited_by
    from invitations i
    where i.team_space_id = p_team_space_id
      and (i.invited_user_id = u.id or lower(i.email) = lower(u.email))
    order by i.created_at desc
    limit 1
  ) inv on true
  left join users inviter on inviter.id = inv.invited_by
  where m.team_space_id = p_team_space_id
    and a.last_sign_in_at is null

  union all

  -- Invite waiting for a first sign-in
  select
    'invite'::text,
    iv.id,
    iv.email,
    null::text,
    iv.role::text,
    iv.created_at,
    inviter.name
  from invites iv
  left join users inviter on inviter.id = iv.invited_by
  where iv.team_space_id = p_team_space_id
    and iv.accepted_at is null
    -- Already in the department another way: not waiting on anything
    and not exists (
      select 1 from memberships m
      join users u on u.id = m.user_id
      where m.team_space_id = p_team_space_id and lower(u.email) = lower(iv.email)
    )
  order by 6 desc;
end;
$$;

revoke execute on function public.department_pending_invites(uuid) from public, anon;
grant execute on function public.department_pending_invites(uuid) to authenticated;

-- ─── 2. Taking one back ─────────────────────────────────────────────────────
create or replace function public.revoke_department_invite(p_team_space_id uuid, p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_org uuid;
  v_email text;
  v_has_signed_in boolean;
  v_role_key text;
begin
  if auth.uid() is null or not mfa_satisfied() then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if not has_permission('member.add', p_team_space_id) then
    raise exception 'You can''t change this department''s invites.' using errcode = '42501';
  end if;

  select organization_id into v_org from team_spaces where id = p_team_space_id;

  if p_kind = 'invite' then
    delete from invites
    where id = p_id and team_space_id = p_team_space_id and accepted_at is null;
    if not found then
      raise exception 'That invite was already accepted or taken back.' using errcode = 'P0002';
    end if;
    return;
  end if;

  if p_kind <> 'account' then
    raise exception 'Unknown invite kind.' using errcode = '22023';
  end if;

  -- Lock the person and their sign-in record: a sign-in writes
  -- auth.users.last_sign_in_at, so it waits until this is done, and one that
  -- got in first is seen here
  select u.email, a.last_sign_in_at is not null, membership_role_key(m.team_space_id, m.role)
    into v_email, v_has_signed_in, v_role_key
  from users u
  join auth.users a on a.id = u.id
  join memberships m on m.user_id = u.id and m.team_space_id = p_team_space_id
  where u.id = p_id
  for update of u, a;

  if not found then
    raise exception 'That person isn''t invited to this department.' using errcode = 'P0002';
  end if;
  if v_has_signed_in then
    raise exception 'They have already joined. Remove them from the Team Space instead.' using errcode = 'P0001';
  end if;
  -- An organization role (Owner, Organization Admin) is only taken away by
  -- someone who may give roles (memberships_guard_org_roles doesn't run for
  -- this function's owner)
  if v_role_key in (select r.key from rbac_roles r where r.scope = 'organization')
     and not has_org_permission('member.assign_role', v_org) then
    raise exception 'Only an organization admin can take back an organization admin''s invite.' using errcode = '42501';
  end if;

  delete from memberships where user_id = p_id and team_space_id = p_team_space_id;

  update invitations set status = 'revoked'
  where team_space_id = p_team_space_id and status = 'pending'
    and (invited_user_id = p_id or lower(email) = lower(v_email));

  delete from invites
  where team_space_id = p_team_space_id and accepted_at is null and lower(email) = lower(v_email);

  -- Still invited to another department: they stay in the organization
  if exists (select 1 from memberships where user_id = p_id) then
    return;
  end if;

  -- Their last department: they leave the organization (as in
  -- remove_from_organization, minus what someone who never signed in can't have)
  update tasks set assignee_id = null
  where assignee_id = p_id and organization_id = v_org and status <> 'done';

  delete from project_members pm
  using project_spaces ps, team_spaces ts
  where pm.user_id = p_id
    and ps.id = pm.project_id
    and ts.id = ps.team_space_id
    and ts.organization_id = v_org;

  delete from chat_channel_members where user_id = p_id;
  delete from notifications where user_id = p_id;

  delete from invites
  where organization_id = v_org and accepted_at is null and lower(email) = lower(v_email);
  update invitations set status = 'revoked'
  where organization_id = v_org and status = 'pending'
    and (invited_user_id = p_id or lower(email) = lower(v_email));

  update users set reports_to = null
  where reports_to = p_id and organization_id = v_org;

  update users set organization_id = null, reports_to = null, job_title = null
  where id = p_id and organization_id = v_org;
end;
$$;

revoke execute on function public.revoke_department_invite(uuid, text, uuid) from public, anon;
grant execute on function public.revoke_department_invite(uuid, text, uuid) to authenticated;
