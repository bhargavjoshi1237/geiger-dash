-- Guard org membership and plan
--
-- An organization's owner could write straight to public.organizations and public.organization_users through the API, and
-- so add any user id as a member without that person agreeing. Members are who the org's own SSO provider may sign in
-- (lib/oauth/session.js) and whose email organization_members returns. The owner could also write their own plan into
-- metadata.subscription. Anyone holding an invite link, not only the person invited, could accept it.
--
-- * public.organizations: session clients can no longer change id, slug, owner, created_by or metadata, and may only create
--   an organization they own themselves with no slug or plan in it. The avatar and other plain columns still save.
-- * public.organization_users: session clients can no longer insert or update rows. No app does; joining and role changes
--   go through the SECURITY DEFINER RPCs or the service role. Leaving and removing (delete) are unchanged.
-- * set_organization_member_role changes the role of an existing member and no longer adds a new one.
-- * accept_invite also requires the caller's confirmed email to be the invited address; otherwise it raises
--   'invite_email_mismatch', which app/invite/[token]/route.js and utils/supabase/middleware.js turn into a message.
--
-- The organizations guard is SECURITY INVOKER on purpose: current_user is then 'authenticated' for a direct API write and
-- the function owner inside a SECURITY DEFINER RPC, so the RPCs keep working. It runs beside organizations_guard_ownership
-- (20261030104949), which still covers the RPCs.
--
-- Owns (new): public.guard_organization_server_fields() and its trigger organizations_guard_server_fields.
-- Becomes the owner of: public.accept_invite(text), from 20260629212509_org_invites;
--   public.set_organization_member_role(uuid, uuid, text), from 20260708201329_org_members.
-- Drops: organization_users_insert (20261024195500_harden_org_and_roles_rls) and organization_users_update
--   (20260629212507_org_abilities_rls). @down restores all four as they were.

-- @up

create or replace function public.guard_organization_server_fields()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.created_by is distinct from auth.uid() or (new.owner is not null and new.owner <> auth.uid()) then
      raise exception 'You can only create an organization you own.' using errcode = '42501';
    end if;
    if coalesce(new.metadata, '{}'::jsonb) not in ('{}'::jsonb, jsonb_build_object('members', jsonb_build_array(auth.uid()::text))) then
      raise exception 'An organization''s plan and members are set by Geiger.' using errcode = '42501';
    end if;
    if new.slug is not null then
      raise exception 'An organization''s address is set by Geiger.' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.owner is distinct from old.owner or new.created_by is distinct from old.created_by then
    raise exception 'An organization''s owner can''t be changed here.' using errcode = '42501';
  end if;
  if new.id is distinct from old.id or new.slug is distinct from old.slug then
    raise exception 'An organization''s address is set by Geiger.' using errcode = '42501';
  end if;
  if new.metadata is distinct from old.metadata then
    raise exception 'An organization''s plan and members are set by Geiger.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists organizations_guard_server_fields on public.organizations;
create trigger organizations_guard_server_fields
before insert or update on public.organizations
for each row execute function public.guard_organization_server_fields();

drop policy if exists organization_users_insert on public.organization_users;
drop policy if exists organization_users_update on public.organization_users;
revoke insert, update on public.organization_users from anon, authenticated;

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

create or replace function public.accept_invite(p_token text)
returns table (organization_id uuid, org_name text)
language plpgsql security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  inv public.organization_invites%rowtype;
  org public.organizations%rowtype;
  members jsonb;
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into inv from public.organization_invites where token = p_token and status = 'pending' limit 1;
  if not found then
    return;
  end if;

  -- The link alone isn't enough: it must be opened by the account that owns the invited address.
  if not exists (
    select 1 from auth.users u
    where u.id = uid
      and u.email_confirmed_at is not null
      and lower(btrim(u.email)) = lower(btrim(inv.email))
  ) then
    raise exception 'invite_email_mismatch' using errcode = '42501';
  end if;

  select * into org from public.organizations where id = inv.organization_id and deleted_at is null;
  if not found then
    return;
  end if;

  if not exists (
    select 1 from public.organization_users ou
    where ou.organization = org.id and ou."user" = uid
  ) then
    insert into public.organization_users (organization, "user", role)
    values (org.id, uid, inv.role);
  end if;

  members := case when jsonb_typeof(org.metadata->'members') = 'array' then org.metadata->'members' else '[]'::jsonb end;
  if not (members ? uid::text) then
    update public.organizations
    set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('members', members || to_jsonb(uid::text))
    where id = org.id;
  end if;

  update public.organization_invites
  set status = 'accepted', accepted_at = now(), accepted_by = uid
  where id = inv.id;

  organization_id := org.id;
  org_name := org.name;
  return next;
end;
$$;

-- @down

create or replace function public.accept_invite(p_token text)
returns table (organization_id uuid, org_name text)
language plpgsql security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  inv public.organization_invites%rowtype;
  org public.organizations%rowtype;
  members jsonb;
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into inv from public.organization_invites where token = p_token and status = 'pending' limit 1;
  if not found then
    return;
  end if;

  select * into org from public.organizations where id = inv.organization_id and deleted_at is null;
  if not found then
    return;
  end if;

  if not exists (
    select 1 from public.organization_users ou
    where ou.organization = org.id and ou."user" = uid
  ) then
    insert into public.organization_users (organization, "user", role)
    values (org.id, uid, inv.role);
  end if;

  members := case when jsonb_typeof(org.metadata->'members') = 'array' then org.metadata->'members' else '[]'::jsonb end;
  if not (members ? uid::text) then
    update public.organizations
    set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('members', members || to_jsonb(uid::text))
    where id = org.id;
  end if;

  update public.organization_invites
  set status = 'accepted', accepted_at = now(), accepted_by = uid
  where id = inv.id;

  organization_id := org.id;
  org_name := org.name;
  return next;
end;
$$;

create or replace function public.set_organization_member_role(p_org uuid, p_user uuid, p_role text)
returns boolean
language plpgsql volatile security definer set search_path = public, auth
as $$
declare
  v_owner uuid;
  v_creator uuid;
  r public."Role";
  updated int;
begin
  if p_user is null or coalesce(btrim(p_role), '') = '' then
    return false;
  end if;
  if not public.has_org_ability(p_org, 'members.manage') then
    return false;
  end if;

  select o.owner, o.created_by into v_owner, v_creator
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

  if updated = 0 then
    insert into public.organization_users (organization, "user", role)
    values (p_org, p_user, r);
  end if;

  return true;
end;
$$;

grant insert, update on public.organization_users to authenticated;

drop policy if exists organization_users_update on public.organization_users;
create policy organization_users_update on public.organization_users
  for update using (public.has_org_ability(organization, 'members.manage'))
  with check (public.has_org_ability(organization, 'members.manage'));

drop policy if exists organization_users_insert on public.organization_users;
create policy organization_users_insert on public.organization_users
  for insert to authenticated
  with check (
    "user" is not null
    and "user" <> auth.uid()
    and public.has_org_ability(organization, 'members.add')
    and (
      lower(coalesce(role::text, '')) not in ('owner', 'admin')
      or public.org_role(organization) = 'owner'
    )
  );

drop trigger if exists organizations_guard_server_fields on public.organizations;
drop function if exists public.guard_organization_server_fields();
