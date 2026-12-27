-- Organization owner membership
--
-- The apps read a person's role from public.organization_users, but the "new organization" form on /org wrote only the
-- public.organizations row. Such an owner had no role anywhere: Events, Forms, Comms and Grey refused to set up a new
-- project's roles and showed an empty app, and Flow, Notes and Pods didn't see the project at all.
--
-- * Every new organization now gets its owner's 'Owner' membership from a trigger, however it was created.
--   create_organization and flow_ensure_user_organization look before they insert, so they don't add a second one.
-- * Owners who have no membership row today get one. Existing rows and their roles are left alone.
--
-- Owns (new): public.add_organization_owner_membership() and its trigger organizations_add_owner_membership.

-- @up

create or replace function public.add_organization_owner_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := coalesce(new.owner, new.created_by);
begin
  if v_owner is not null and not exists (
    select 1 from public.organization_users ou where ou.organization = new.id and ou."user" = v_owner
  ) then
    insert into public.organization_users (organization, "user", role) values (new.id, v_owner, 'Owner');
  end if;
  return null;
end;
$$;
revoke all on function public.add_organization_owner_membership() from public, anon, authenticated;

drop trigger if exists organizations_add_owner_membership on public.organizations;
create trigger organizations_add_owner_membership
after insert on public.organizations
for each row execute function public.add_organization_owner_membership();

insert into public.organization_users (organization, "user", role)
select o.id, u.id, 'Owner'
  from public.organizations o
  join auth.users u on u.id = coalesce(o.owner, o.created_by)
 where o.deleted_at is null
   and not exists (
     select 1 from public.organization_users ou where ou.organization = o.id and ou."user" = u.id
   );

-- @down

-- Memberships already added stay: removing them would lock those owners out again.
drop trigger if exists organizations_add_owner_membership on public.organizations;
drop function if exists public.add_organization_owner_membership();
