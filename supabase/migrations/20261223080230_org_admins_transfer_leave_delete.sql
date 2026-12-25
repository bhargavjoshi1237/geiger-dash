-- Org admins transfer leave delete
--
-- Gives an organization Admins, and lets its owner hand it over or delete it and its members leave it.
--
-- * Admins (organization_users.role = 'Admin') hold every members.* ability: they invite, approve join requests, set
--   roles and remove people. Billing, settings, add-ons and ownership stay with the owner. Only the owner makes, changes
--   or removes an Admin.
-- * 'Owner' can no longer be given as a role or invited; transfer_organization_ownership is the one way to change owner.
--   It moves both owner and created_by, because every product treats either as the owner, keeps the first creator in
--   metadata.original_creator, and leaves the previous owner an Admin.
-- * delete_organization needs the owner and the organization's exact name, and refuses while any product still has a
--   project in it. The row is kept with deleted_at set, so it can be restored by hand.
-- * A deleted organization has no members: is_org_member and org_role answer as if nobody belongs.
-- * Rows are no longer deleted or written straight through the API: leaving, removing and deleting go through the
--   functions here, and an invite can only be revoked. No app does any of these another way.
--
-- Owns (new): public.transfer_organization_ownership(uuid, uuid), public.leave_organization(uuid),
--   public.delete_organization(uuid, text), policy organization_invites_revoke.
-- Becomes the owner of: public.is_org_member(uuid) and public.org_role(uuid), from 20260629212507_org_abilities_rls;
--   public.has_org_ability(uuid, text), from 20261024200100_fix_has_org_ability_role_key;
--   public.set_organization_member_role(uuid, uuid, text), from 20261223045048_guard_org_membership_and_plan;
--   public.remove_organization_member(uuid, uuid), from 20260708201329_org_members;
--   public.invite_to_organization(uuid, text[], text), from 20260629212509_org_invites.
-- Drops: organizations_delete and organization_users_delete (20260629212507_org_abilities_rls),
--   organization_invites_write (20260629212509_org_invites). @down restores all of the above as they were; members who
--   were made Admin keep that role value, which then gives no extra access.
-- Depends on: 20261223080229_org_admin_role_value, public.is_verified_org_owner (20261030104949).

-- @up

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select target_org is not null and auth.uid() is not null and exists (
    select 1 from public.organizations o
    where o.id = target_org
      and o.deleted_at is null
      and (
        o.created_by = auth.uid()
        or o.owner = auth.uid()
        or (jsonb_typeof(o.metadata->'members') = 'array' and (o.metadata->'members') ? auth.uid()::text)
        or exists (
          select 1 from public.organization_users ou
          where ou.organization = o.id and ou."user" = auth.uid()
        )
      )
  );
$$;

create or replace function public.org_role(target_org uuid)
returns text
language plpgsql stable security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  r text;
begin
  if uid is null or target_org is null then
    return null;
  end if;

  -- A deleted organization has no members.
  if not exists (
    select 1 from public.organizations o where o.id = target_org and o.deleted_at is null
  ) then
    return null;
  end if;

  if exists (
    select 1 from public.organizations o
    where o.id = target_org and (o.created_by = uid or o.owner = uid)
  ) then
    return 'owner';
  end if;

  select lower(ou.role::text) into r
  from public.organization_users ou
  where ou.organization = target_org and ou."user" = uid
  limit 1;
  if r is not null then
    return r;
  end if;

  if exists (
    select 1 from public.organizations o
    where o.id = target_org
      and jsonb_typeof(o.metadata->'members') = 'array'
      and (o.metadata->'members') ? uid::text
  ) then
    return 'user';
  end if;

  return null;
end;
$$;

create or replace function public.has_org_ability(target_org uuid, ability text)
returns boolean
language plpgsql stable security definer set search_path = public, auth
as $$
declare
  v_role_key text;
begin
  if auth.uid() is null then
    return false;
  end if;

  v_role_key := public.org_role(has_org_ability.target_org);
  if v_role_key is null then
    return false;
  end if;

  -- Owners can do anything.
  if v_role_key = 'owner' then
    return true;
  end if;

  -- Admins manage people; everything else about the organization stays with its owner.
  if v_role_key = 'admin' and split_part(has_org_ability.ability, '.', 1) = 'members' then
    return true;
  end if;

  -- Open modules are available to every member.
  if exists (
    select 1 from public.org_open_module om
    where om.module = split_part(has_org_ability.ability, '.', 1)
  ) then
    return true;
  end if;

  -- Otherwise require an explicit per-role grant ('*' = all abilities).
  return exists (
    select 1 from public.org_role_ability ra
    where ra.organization_id = has_org_ability.target_org
      and ra.role_key = v_role_key
      and (ra.ability = has_org_ability.ability or ra.ability = '*')
  );
end;
$$;

create or replace function public.set_organization_member_role(p_org uuid, p_user uuid, p_role text)
returns boolean
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_creator uuid;
  v_members jsonb;
  r public."Role";
  updated int;
begin
  if p_user is null or coalesce(btrim(p_role), '') = '' then
    return false;
  end if;
  if not public.has_org_ability(p_org, 'members.manage') then
    return false;
  end if;

  select o.owner, o.created_by, o.metadata->'members' into v_owner, v_creator, v_members
  from public.organizations o where o.id = p_org;
  if p_user = v_owner or p_user = v_creator then
    return false;
  end if;

  begin
    r := p_role::public."Role";
  exception when others then
    return false;
  end;

  -- Ownership moves only through transfer_organization_ownership.
  if r::text = 'Owner' then
    return false;
  end if;
  -- Only the owner makes someone an Admin or changes one.
  if not public.is_verified_org_owner(p_org) and (
    r::text = 'Admin'
    or exists (
      select 1 from public.organization_users ou
      where ou.organization = p_org and ou."user" = p_user and ou.role::text in ('Owner', 'Admin')
    )
  ) then
    return false;
  end if;

  update public.organization_users
  set role = r
  where organization = p_org and "user" = p_user;
  get diagnostics updated = row_count;

  -- Members from before organization_users exist only in metadata.members; anyone else has to be invited.
  if updated = 0 then
    if jsonb_typeof(v_members) is distinct from 'array' or not (v_members ? p_user::text) then
      return false;
    end if;
    insert into public.organization_users (organization, "user", role)
    values (p_org, p_user, r);
  end if;

  return true;
end;
$$;

create or replace function public.remove_organization_member(p_org uuid, p_user uuid)
returns boolean
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_creator uuid;
  members jsonb;
begin
  if p_user is null or not public.has_org_ability(p_org, 'members.manage') then
    return false;
  end if;

  select o.owner, o.created_by into v_owner, v_creator
  from public.organizations o where o.id = p_org;
  if p_user = v_owner or p_user = v_creator then
    return false;
  end if;

  -- Only the owner removes an Admin.
  if not public.is_verified_org_owner(p_org) and exists (
    select 1 from public.organization_users ou
    where ou.organization = p_org and ou."user" = p_user and ou.role::text in ('Owner', 'Admin')
  ) then
    return false;
  end if;

  delete from public.organization_users
  where organization = p_org and "user" = p_user;

  select case when jsonb_typeof(o.metadata->'members') = 'array'
              then o.metadata->'members' else '[]'::jsonb end
    into members
  from public.organizations o where o.id = p_org;

  if members ? p_user::text then
    update public.organizations
    set metadata = coalesce(metadata, '{}'::jsonb)
                   || jsonb_build_object('members', members - p_user::text)
    where id = p_org;
  end if;

  return true;
end;
$$;

create or replace function public.invite_to_organization(p_org uuid, p_emails text[], p_role text default 'User')
returns table (email text, token text)
language plpgsql security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  e text;
  norm text;
  tok text;
  r public."Role";
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not public.has_org_ability(p_org, 'members.add') then
    raise exception 'Not allowed to invite to this organization' using errcode = '42501';
  end if;

  begin
    r := p_role::public."Role";
  exception when others then
    r := 'User';
  end;

  if r::text = 'Owner' then
    raise exception 'An organization has one owner. Invite them first, then transfer ownership.' using errcode = '42501';
  end if;
  if r::text = 'Admin' and not public.is_verified_org_owner(p_org) then
    raise exception 'Only the owner can invite an Admin.' using errcode = '42501';
  end if;

  foreach e in array coalesce(p_emails, array[]::text[]) loop
    norm := lower(btrim(e));
    if norm = '' or position('@' in norm) = 0 then
      continue;
    end if;

    select oi.token into tok
    from public.organization_invites oi
    where oi.organization_id = p_org and lower(oi.email) = norm and oi.status = 'pending'
    limit 1;

    if tok is null then
      -- 64 hex chars from two core gen_random_uuid()s (avoids pgcrypto/schema issues).
      tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
      insert into public.organization_invites (organization_id, email, role, token, invited_by)
      values (p_org, norm, r, tok, uid);
    elsif r::text <> 'User' then
      -- Inviting again with a chosen role updates the waiting invite; only the owner changes an Admin's.
      update public.organization_invites oi
      set role = r
      where oi.token = tok
        and (oi.role::text <> 'Admin' or public.is_verified_org_owner(p_org));
    end if;

    email := norm;
    token := tok;
    return next;
    tok := null;
  end loop;
end;
$$;

-- Hands the organization to someone who already belongs to it.
-- Returns 'transferred', 'forbidden' (not the owner), 'already_owner' or 'not_a_member'.
create or replace function public.transfer_organization_ownership(p_org uuid, p_to uuid)
returns text
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  org public.organizations%rowtype;
  members jsonb;
  person uuid;
begin
  -- Locked first, so two transfers at once can't both pass the owner check.
  select * into org from public.organizations o where o.id = p_org and o.deleted_at is null for update;
  if not found or not public.is_verified_org_owner(p_org) then
    return 'forbidden';
  end if;
  if p_to = org.owner and p_to = org.created_by then
    return 'already_owner';
  end if;

  members := case when jsonb_typeof(org.metadata->'members') = 'array' then org.metadata->'members' else '[]'::jsonb end;
  if p_to is null
    or not exists (select 1 from auth.users u where u.id = p_to)
    or not (
      coalesce(p_to = org.owner, false)
      or coalesce(p_to = org.created_by, false)
      or members ? p_to::text
      or exists (select 1 from public.organization_users ou where ou.organization = p_org and ou."user" = p_to)
    )
  then
    return 'not_a_member';
  end if;

  -- Everyone involved stays listed as a member, with their new role.
  for person in
    select distinct u from unnest(array[org.owner, org.created_by, p_to]) u where u is not null
  loop
    update public.organization_users
    set role = (case when person = p_to then 'Owner' else 'Admin' end)::public."Role"
    where organization = p_org and "user" = person;
    if not found then
      insert into public.organization_users (organization, "user", role)
      values (p_org, person, (case when person = p_to then 'Owner' else 'Admin' end)::public."Role");
    end if;
    if not (members ? person::text) then
      members := members || to_jsonb(person::text);
    end if;
  end loop;

  update public.organizations
  set owner = p_to,
      created_by = p_to,
      metadata = jsonb_build_object('original_creator', org.created_by)
                 || coalesce(org.metadata, '{}'::jsonb)
                 || jsonb_build_object('members', members)
  where id = p_org;

  return 'transferred';
end;
$$;

-- The caller leaves. Returns 'left', 'owner' (transfer or delete it first) or 'not_a_member'.
create or replace function public.leave_organization(p_org uuid)
returns text
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  org public.organizations%rowtype;
begin
  select * into org from public.organizations o where o.id = p_org and o.deleted_at is null for update;
  if not found or not public.is_org_member(p_org) then
    return 'not_a_member';
  end if;
  if uid = org.owner or uid = org.created_by then
    return 'owner';
  end if;

  delete from public.organization_users where organization = p_org and "user" = uid;

  if jsonb_typeof(org.metadata->'members') = 'array' and (org.metadata->'members') ? uid::text then
    update public.organizations
    set metadata = org.metadata || jsonb_build_object('members', (org.metadata->'members') - uid::text)
    where id = p_org;
  end if;

  return 'left';
end;
$$;

-- Deletes the organization once it is empty. Returns 'deleted', 'forbidden' (not the owner), 'name_mismatch' or
-- 'has_projects'.
create or replace function public.delete_organization(p_org uuid, p_name text)
returns text
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  org public.organizations%rowtype;
begin
  select * into org from public.organizations o where o.id = p_org and o.deleted_at is null for update;
  if not found or not public.is_verified_org_owner(p_org) then
    return 'forbidden';
  end if;
  if btrim(coalesce(p_name, '')) is distinct from coalesce(nullif(btrim(org.name), ''), 'Untitled organization') then
    return 'name_mismatch';
  end if;

  if exists (
    select 1 from public.projects p where p.organization_id = p_org and p.deleted_at is null
  ) or exists (
    select 1 from public.organization_project op
    join public.projects p on p.id = op.project
    where op.organisition = p_org and p.deleted_at is null
  ) then
    return 'has_projects';
  end if;

  update public.organization_invites set status = 'revoked' where organization_id = p_org and status = 'pending';
  update public.organization_join_requests set deleted_at = now()
  where organization = p_org and status = 'pending' and deleted_at is null;
  -- Its sign-in provider and address stop working, and the address can be claimed again.
  update public.org_oauth_providers set enabled = false, verified_domains = '{}', deleted_at = now()
  where organization_id = p_org and deleted_at is null;
  update public.org_domains set status = 'disabled', deleted_at = now()
  where organization_id = p_org and deleted_at is null;

  update public.organizations
  set deleted_at = now(),
      is_active = false,
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('deleted_by', auth.uid())
  where id = p_org;

  return 'deleted';
end;
$$;

revoke all on function public.transfer_organization_ownership(uuid, uuid) from public, anon;
grant execute on function public.transfer_organization_ownership(uuid, uuid) to authenticated, service_role;
revoke all on function public.leave_organization(uuid) from public, anon;
grant execute on function public.leave_organization(uuid) to authenticated, service_role;
revoke all on function public.delete_organization(uuid, text) from public, anon;
grant execute on function public.delete_organization(uuid, text) to authenticated, service_role;

drop policy if exists organizations_delete on public.organizations;
revoke delete on public.organizations from authenticated;

drop policy if exists organization_users_delete on public.organization_users;
revoke delete on public.organization_users from authenticated;

-- A session may only turn a waiting invite into a revoked one; everything else goes through invite_to_organization.
drop policy if exists organization_invites_write on public.organization_invites;
drop policy if exists organization_invites_revoke on public.organization_invites;
create policy organization_invites_revoke on public.organization_invites
  for update to authenticated
  using (
    status = 'pending'
    and public.has_org_ability(organization_id, 'members.add')
    and (role::text not in ('Owner', 'Admin') or public.is_verified_org_owner(organization_id))
  )
  with check (status = 'revoked');
revoke insert, update, delete on public.organization_invites from authenticated;
grant update (status) on public.organization_invites to authenticated;

-- 'Owner' isn't a role someone can be invited to any more, so a waiting invite for it joins as a regular member.
update public.organization_invites set role = 'User' where status = 'pending' and role::text = 'Owner';

-- @down

revoke update (status) on public.organization_invites from authenticated;
grant select, insert, update, delete on public.organization_invites to authenticated;
drop policy if exists organization_invites_revoke on public.organization_invites;
drop policy if exists organization_invites_write on public.organization_invites;
create policy organization_invites_write on public.organization_invites
  for all using (public.has_org_ability(organization_id, 'members.add'))
  with check (public.has_org_ability(organization_id, 'members.add'));

grant delete on public.organization_users to authenticated;
drop policy if exists organization_users_delete on public.organization_users;
create policy organization_users_delete on public.organization_users
  for delete using ("user" = auth.uid() or public.has_org_ability(organization, 'members.manage'));

grant delete on public.organizations to authenticated;
drop policy if exists organizations_delete on public.organizations;
create policy organizations_delete on public.organizations
  for delete using (public.has_org_ability(id, 'org.delete'));

drop function if exists public.delete_organization(uuid, text);
drop function if exists public.leave_organization(uuid);
drop function if exists public.transfer_organization_ownership(uuid, uuid);

create or replace function public.invite_to_organization(p_org uuid, p_emails text[], p_role text default 'User')
returns table (email text, token text)
language plpgsql security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  e text;
  norm text;
  tok text;
  r public."Role";
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not public.has_org_ability(p_org, 'members.add') then
    raise exception 'Not allowed to invite to this organization' using errcode = '42501';
  end if;

  begin
    r := p_role::public."Role";
  exception when others then
    r := 'User';
  end;

  foreach e in array coalesce(p_emails, array[]::text[]) loop
    norm := lower(btrim(e));
    if norm = '' or position('@' in norm) = 0 then
      continue;
    end if;

    select oi.token into tok
    from public.organization_invites oi
    where oi.organization_id = p_org and lower(oi.email) = norm and oi.status = 'pending'
    limit 1;

    if tok is null then
      -- 64 hex chars from two core gen_random_uuid()s (avoids pgcrypto/schema issues).
      tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
      insert into public.organization_invites (organization_id, email, role, token, invited_by)
      values (p_org, norm, r, tok, uid);
    end if;

    email := norm;
    token := tok;
    return next;
    tok := null;
  end loop;
end;
$$;

create or replace function public.remove_organization_member(p_org uuid, p_user uuid)
returns boolean
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_creator uuid;
  members jsonb;
begin
  if p_user is null or not public.has_org_ability(p_org, 'members.manage') then
    return false;
  end if;

  select o.owner, o.created_by into v_owner, v_creator
  from public.organizations o where o.id = p_org;
  if p_user = v_owner or p_user = v_creator then
    return false;
  end if;

  delete from public.organization_users
  where organization = p_org and "user" = p_user;

  select case when jsonb_typeof(o.metadata->'members') = 'array'
              then o.metadata->'members' else '[]'::jsonb end
    into members
  from public.organizations o where o.id = p_org;

  if members ? p_user::text then
    update public.organizations
    set metadata = coalesce(metadata, '{}'::jsonb)
                   || jsonb_build_object('members', members - p_user::text)
    where id = p_org;
  end if;

  return true;
end;
$$;

create or replace function public.set_organization_member_role(p_org uuid, p_user uuid, p_role text)
returns boolean
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_creator uuid;
  v_members jsonb;
  r public."Role";
  updated int;
begin
  if p_user is null or coalesce(btrim(p_role), '') = '' then
    return false;
  end if;
  if not public.has_org_ability(p_org, 'members.manage') then
    return false;
  end if;

  select o.owner, o.created_by, o.metadata->'members' into v_owner, v_creator, v_members
  from public.organizations o where o.id = p_org;
  if p_user = v_owner or p_user = v_creator then
    return false;
  end if;

  begin
    r := p_role::public."Role";
  exception when others then
    return false;
  end;

  update public.organization_users
  set role = r
  where organization = p_org and "user" = p_user;
  get diagnostics updated = row_count;

  -- Members from before organization_users exist only in metadata.members; anyone else has to be invited.
  if updated = 0 then
    if jsonb_typeof(v_members) is distinct from 'array' or not (v_members ? p_user::text) then
      return false;
    end if;
    insert into public.organization_users (organization, "user", role)
    values (p_org, p_user, r);
  end if;

  return true;
end;
$$;

create or replace function public.has_org_ability(target_org uuid, ability text)
returns boolean
language plpgsql stable security definer set search_path = public, auth
as $$
declare
  v_role_key text;
begin
  if auth.uid() is null then
    return false;
  end if;

  v_role_key := public.org_role(has_org_ability.target_org);
  if v_role_key is null then
    return false;
  end if;

  -- Owners can do anything.
  if v_role_key = 'owner' then
    return true;
  end if;

  -- Open modules are available to every member.
  if exists (
    select 1 from public.org_open_module om
    where om.module = split_part(has_org_ability.ability, '.', 1)
  ) then
    return true;
  end if;

  -- Otherwise require an explicit per-role grant ('*' = all abilities).
  return exists (
    select 1 from public.org_role_ability ra
    where ra.organization_id = has_org_ability.target_org
      and ra.role_key = v_role_key
      and (ra.ability = has_org_ability.ability or ra.ability = '*')
  );
end;
$$;

create or replace function public.org_role(target_org uuid)
returns text
language plpgsql stable security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  r text;
begin
  if uid is null or target_org is null then
    return null;
  end if;

  if exists (
    select 1 from public.organizations o
    where o.id = target_org and (o.created_by = uid or o.owner = uid)
  ) then
    return 'owner';
  end if;

  select lower(ou.role::text) into r
  from public.organization_users ou
  where ou.organization = target_org and ou."user" = uid
  limit 1;
  if r is not null then
    return r;
  end if;

  if exists (
    select 1 from public.organizations o
    where o.id = target_org
      and jsonb_typeof(o.metadata->'members') = 'array'
      and (o.metadata->'members') ? uid::text
  ) then
    return 'user';
  end if;

  return null;
end;
$$;

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql stable security definer set search_path = public, auth
as $$
  select target_org is not null and auth.uid() is not null and (
    exists (
      select 1 from public.organizations o
      where o.id = target_org and (o.created_by = auth.uid() or o.owner = auth.uid())
    )
    or exists (
      select 1 from public.organization_users ou
      where ou.organization = target_org and ou."user" = auth.uid()
    )
    or exists (
      select 1 from public.organizations o
      where o.id = target_org
        and jsonb_typeof(o.metadata->'members') = 'array'
        and (o.metadata->'members') ? auth.uid()::text
    )
  );
$$;
