-- Close email log access
--
-- email.messages keeps the full body of every email the suite sends, live invite and set-password links included, and
-- 20260629212506_email let any signed-in user read all of it. email.templates had a matching "manage" policy. The app
-- reads and writes both through the service role only (lib/email/service.js), so session clients lose all access.
--
-- Drops: "Authenticated read messages" on email.messages and "Authenticated manage templates" on email.templates,
-- both from 20260629212506_email, with their grants. @down restores them exactly, which reopens the hole.

-- @up
drop policy if exists "Authenticated read messages" on email.messages;
drop policy if exists "Authenticated manage templates" on email.templates;

revoke all on email.messages from anon, authenticated;
revoke all on email.templates from anon, authenticated;
revoke all on email.api_keys from anon, authenticated;

-- @down
grant select on email.templates to anon, authenticated;
grant select on email.messages to authenticated;

drop policy if exists "Authenticated manage templates" on email.templates;
create policy "Authenticated manage templates" on email.templates
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated read messages" on email.messages;
create policy "Authenticated read messages" on email.messages
  for select
  using (auth.role() = 'authenticated');
