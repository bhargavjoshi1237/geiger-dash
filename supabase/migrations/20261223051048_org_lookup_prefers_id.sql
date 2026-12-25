-- Org lookup prefers id
--
-- Both lookups matched an organization by id or by slug and took whichever came first. An owner could give their organization
-- another one's id as its slug and receive the join requests meant for it. Text shaped like an id is now matched only as an id.
-- 20261223045048 also stops session clients from changing a slug; create_organization can still derive one from any name.
--
-- Becomes the owner of: public.find_organization(text), from 20260704070748_fix_org_member_count;
--   public.request_to_join_organization(text, text), from 20261024200000_organization_join_requests. Only the slug match
--   changes; @down restores both.

-- @up

create or replace function public.find_organization(q text)
returns table (id uuid, name text, slug text, member_count int)
language sql stable security definer set search_path = public, auth
as $$
  select o.id, o.name, o.slug,
    (
      select count(distinct m)::int
      from (
        select ou."user"::text as m
        from public.organization_users ou
        where ou.organization = o.id
        union
        select jsonb_array_elements_text(
          case when jsonb_typeof(o.metadata->'members') = 'array'
               then o.metadata->'members' else '[]'::jsonb end
        )
        union
        select o.created_by::text where o.created_by is not null
        union
        select o.owner::text where o.owner is not null
      ) members
    ) as member_count
  from public.organizations o
  where o.deleted_at is null
    and auth.uid() is not null
    and (
      (q ~ '^[0-9a-fA-F-]{36}$' and o.id = q::uuid)
      or (q !~ '^[0-9a-fA-F-]{36}$' and o.slug = lower(q))
    )
  limit 1;
$$;

create or replace function public.request_to_join_organization(q text, p_message text default null)
returns table (id uuid, name text, status text, request_id uuid)
language plpgsql
volatile
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  org public.organizations%rowtype;
  note text := left(nullif(btrim(coalesce(p_message, '')), ''), 500);
  req uuid;
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into org
  from public.organizations o
  where o.deleted_at is null
    and (
      (q ~ '^[0-9a-fA-F-]{36}$' and o.id = q::uuid)
      or (q !~ '^[0-9a-fA-F-]{36}$' and o.slug = lower(q))
    )
  limit 1;

  if not found then
    return;
  end if;

  if public.is_org_member(org.id) then
    id := org.id;
    name := org.name;
    status := 'member';
    request_id := null;
    return next;
    return;
  end if;

  select r.id into req
  from public.organization_join_requests r
  where r.organization = org.id and r."user" = uid and r.status = 'pending' and r.deleted_at is null
  limit 1;

  if req is null then
    begin
      insert into public.organization_join_requests (organization, "user", message, created_by)
      values (org.id, uid, note, uid)
      returning organization_join_requests.id into req;
    exception when unique_violation then
      -- A concurrent call filed it first; reuse that one.
      select r.id into req
      from public.organization_join_requests r
      where r.organization = org.id and r."user" = uid and r.status = 'pending' and r.deleted_at is null
      limit 1;
    end;
  end if;

  id := org.id;
  name := org.name;
  status := 'pending';
  request_id := req;
  return next;
end;
$$;

-- @down

create or replace function public.find_organization(q text)
returns table (id uuid, name text, slug text, member_count int)
language sql stable security definer set search_path = public, auth
as $$
  select o.id, o.name, o.slug,
    (
      select count(distinct m)::int
      from (
        select ou."user"::text as m
        from public.organization_users ou
        where ou.organization = o.id
        union
        select jsonb_array_elements_text(
          case when jsonb_typeof(o.metadata->'members') = 'array'
               then o.metadata->'members' else '[]'::jsonb end
        )
        union
        select o.created_by::text where o.created_by is not null
        union
        select o.owner::text where o.owner is not null
      ) members
    ) as member_count
  from public.organizations o
  where o.deleted_at is null
    and auth.uid() is not null
    and (
      (q ~ '^[0-9a-fA-F-]{36}$' and o.id = q::uuid)
      or (o.slug is not null and o.slug = lower(q))
    )
  limit 1;
$$;

create or replace function public.request_to_join_organization(q text, p_message text default null)
returns table (id uuid, name text, status text, request_id uuid)
language plpgsql
volatile
security definer
set search_path = public, auth
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  org public.organizations%rowtype;
  note text := left(nullif(btrim(coalesce(p_message, '')), ''), 500);
  req uuid;
begin
  if uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into org
  from public.organizations o
  where o.deleted_at is null
    and (
      (q ~ '^[0-9a-fA-F-]{36}$' and o.id = q::uuid)
      or (o.slug is not null and o.slug = lower(q))
    )
  limit 1;

  if not found then
    return;
  end if;

  if public.is_org_member(org.id) then
    id := org.id;
    name := org.name;
    status := 'member';
    request_id := null;
    return next;
    return;
  end if;

  select r.id into req
  from public.organization_join_requests r
  where r.organization = org.id and r."user" = uid and r.status = 'pending' and r.deleted_at is null
  limit 1;

  if req is null then
    begin
      insert into public.organization_join_requests (organization, "user", message, created_by)
      values (org.id, uid, note, uid)
      returning organization_join_requests.id into req;
    exception when unique_violation then
      -- A concurrent call filed it first; reuse that one.
      select r.id into req
      from public.organization_join_requests r
      where r.organization = org.id and r."user" = uid and r.status = 'pending' and r.deleted_at is null
      limit 1;
    end;
  end if;

  id := org.id;
  name := org.name;
  status := 'pending';
  request_id := req;
  return next;
end;
$$;
