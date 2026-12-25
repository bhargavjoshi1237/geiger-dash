-- Delivery events from Resend look a message up by its provider id.

-- @up
create index if not exists email_messages_provider_idx
  on email.messages (provider_id) where provider_id is not null;

-- @down
drop index if exists email.email_messages_provider_idx;
