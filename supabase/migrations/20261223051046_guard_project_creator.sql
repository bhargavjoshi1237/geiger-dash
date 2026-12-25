-- Guard project creator
--
-- Anyone who may create a project could name any user id as its creator, and an owner could change it later. The team sync
-- functions in Comms, Events and Grey copy the creator's name and email from auth.users into the project's member list, so
-- naming a stranger returned their email. Session clients may now name only themselves, or no one, as a project's creator.
--
-- SECURITY INVOKER on purpose: current_user is 'authenticated' only for a direct API write, so RPCs and the service role are
-- unaffected. It runs beside projects_guard_ownership (20261030104949), which decides who may change the creator at all.
--
-- Owns (new): public.guard_project_creator() and its triggers projects_guard_creator_insert, projects_guard_creator_update.

-- @up

create or replace function public.guard_project_creator()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and new.created_by is not null and new.created_by is distinct from auth.uid() then
    raise exception 'You can only name yourself as a project''s creator.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists projects_guard_creator_insert on public.projects;
create trigger projects_guard_creator_insert
before insert on public.projects
for each row execute function public.guard_project_creator();

drop trigger if exists projects_guard_creator_update on public.projects;
create trigger projects_guard_creator_update
before update on public.projects
for each row
when (old.created_by is distinct from new.created_by)
execute function public.guard_project_creator();

-- @down

drop trigger if exists projects_guard_creator_insert on public.projects;
drop trigger if exists projects_guard_creator_update on public.projects;
drop function if exists public.guard_project_creator();
