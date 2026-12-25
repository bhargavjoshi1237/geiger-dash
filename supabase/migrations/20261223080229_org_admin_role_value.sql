-- Org admin role value
--
-- Adds 'Admin' to public."Role", the organization role enum, so an organization can have members who manage people
-- without owning it. What an Admin may do is set in 20261223080230_org_admins_transfer_leave_delete; it is a separate
-- migration because Postgres can't use a new enum value in the transaction that adds it.
--
-- Postgres can't remove an enum value, so @down leaves it in place. It has no effect until something uses it.

-- @up
alter type public."Role" add value if not exists 'Admin';

-- @down
select 1;
