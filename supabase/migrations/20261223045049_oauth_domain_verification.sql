-- OAuth domain verification
--
-- An organization's SSO provider signs people in by the email it reports, and the owner could list any email domain
-- without owning it, so a provider they run could claim someone else's address. A domain now counts only after a DNS TXT
-- record proves the organization controls it: verified_domains holds the ones that passed, and domain_token is the
-- per-organization value the record must contain (lib/oauth/domain-verification.js). Domains saved before this start
-- unverified, so SSO stays closed for them until the owner adds the record.
--
-- The table also becomes service-role only. The app never read it any other way (lib/oauth/providers.js), and an owner
-- able to write the row through the API could mark their own domains verified.
--
-- Owns (new): org_oauth_providers.verified_domains, org_oauth_providers.domain_token.
-- Drops: org_oauth_providers_owner_all and the authenticated grants, from 20260708201330_org_oauth_providers.

-- @up
alter table public.org_oauth_providers
  add column if not exists verified_domains text[] not null default '{}',
  add column if not exists domain_token text not null default replace(gen_random_uuid()::text, '-', '');

drop policy if exists org_oauth_providers_owner_all on public.org_oauth_providers;
revoke all on public.org_oauth_providers from anon, authenticated;

-- @down
grant all on public.org_oauth_providers to authenticated;

drop policy if exists org_oauth_providers_owner_all on public.org_oauth_providers;
create policy org_oauth_providers_owner_all on public.org_oauth_providers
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

alter table public.org_oauth_providers
  drop column if exists domain_token,
  drop column if exists verified_domains;
