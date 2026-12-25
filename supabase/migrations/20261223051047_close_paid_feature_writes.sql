-- Close paid feature writes
--
-- The plan and add-on checks live in Dash's server actions, but members could skip them by writing these tables through the
-- API: a project's app list (public.plan, public.organization_project) and an organization's subdomain (public.org_domains,
-- which also skipped the reserved-name list). Dash writes all three with the service role and no app writes them from a session.
--
-- * public.plan, public.organization_project: session clients can still read and delete, but no longer insert or update.
-- * public.org_domains: owners can still read their row, which Events does (geiger-events lib/supabase/domains.js), but only
--   the server writes it.
--
-- Owns (new): policy org_domains_owner_select.
-- Drops: plan_insert, plan_update, organization_project_insert, organization_project_update (20260629212507_org_abilities_rls)
--   and org_domains_owner_all (20260714165352_org_domains). @down restores all five.

-- @up

drop policy if exists plan_insert on public.plan;
drop policy if exists plan_update on public.plan;
revoke insert, update on public.plan from anon, authenticated;

drop policy if exists organization_project_insert on public.organization_project;
drop policy if exists organization_project_update on public.organization_project;
revoke insert, update on public.organization_project from anon, authenticated;

drop policy if exists org_domains_owner_all on public.org_domains;
drop policy if exists org_domains_owner_select on public.org_domains;
create policy org_domains_owner_select on public.org_domains
  for select
  using (
    exists (
      select 1 from public.organizations o
      where o.id = organization_id
        and (o.owner = auth.uid() or o.created_by = auth.uid())
    )
  );
revoke insert, update, delete on public.org_domains from anon, authenticated;

-- @down

grant insert, update on public.plan to authenticated;
drop policy if exists plan_insert on public.plan;
drop policy if exists plan_update on public.plan;
create policy plan_insert on public.plan
  for insert with check (public.has_org_ability(organisation, 'projects.create'));
create policy plan_update on public.plan
  for update using (public.has_org_ability(organisation, 'projects.update'))
  with check (public.has_org_ability(organisation, 'projects.update'));

grant insert, update on public.organization_project to authenticated;
drop policy if exists organization_project_insert on public.organization_project;
drop policy if exists organization_project_update on public.organization_project;
create policy organization_project_insert on public.organization_project
  for insert with check (public.has_org_ability(organisition, 'projects.create'));
create policy organization_project_update on public.organization_project
  for update using (public.has_org_ability(organisition, 'projects.update'))
  with check (public.has_org_ability(organisition, 'projects.update'));

grant insert, update, delete on public.org_domains to authenticated;
drop policy if exists org_domains_owner_select on public.org_domains;
drop policy if exists org_domains_owner_all on public.org_domains;
create policy org_domains_owner_all on public.org_domains
  for all
  using (
    exists (
      select 1 from public.organizations o
      where o.id = organization_id
        and (o.owner = auth.uid() or o.created_by = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.organizations o
      where o.id = organization_id
        and (o.owner = auth.uid() or o.created_by = auth.uid())
    )
  );
