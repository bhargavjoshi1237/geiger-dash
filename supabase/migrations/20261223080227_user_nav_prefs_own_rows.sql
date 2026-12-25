-- User nav prefs own rows
--
-- A sidebar preference belongs to one person, so each signed-in person now reads and writes only their own rows. The
-- shared row for visitors without an account is no longer reachable; the apps already show the full sidebar when there
-- is nothing to read, and every workspace needs an account.
--
-- Every app writes user_id as the signed-in user's id and upserts on (product, surface, project_id, user_id), so nothing
-- changes for them. Existing rows are left as they are.
--
-- Owns (new): policy user_nav_prefs_own on public.user_nav_prefs, from 20260804102110_user_nav_prefs.
-- Drops: policy user_nav_prefs_demo_all and anon's grants. @down restores both.

-- @up
drop policy if exists user_nav_prefs_demo_all on public.user_nav_prefs;
drop policy if exists user_nav_prefs_own on public.user_nav_prefs;
create policy user_nav_prefs_own on public.user_nav_prefs
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.user_nav_prefs from anon;

-- @down
grant select, insert, update, delete on public.user_nav_prefs to anon;

drop policy if exists user_nav_prefs_own on public.user_nav_prefs;
drop policy if exists user_nav_prefs_demo_all on public.user_nav_prefs;
create policy user_nav_prefs_demo_all on public.user_nav_prefs
  for all
  to anon, authenticated
  using (true)
  with check (true);
