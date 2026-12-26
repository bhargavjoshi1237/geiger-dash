-- Consent records
--
-- Owns public.consent_records: one row each time a visitor accepts or declines analytics on the public site,
-- kept as proof of consent. Append-only and anonymous: no IP address, user id or email. Only the server writes or reads it.

-- @up
create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  subject_id text not null,
  measurement boolean not null,
  model text not null check (model in ('opt-in', 'opt-out')),
  policy_id text,
  country text,
  region text,
  gpc boolean not null default false,
  banner_version integer not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists consent_records_subject_idx
  on public.consent_records (subject_id, created_at desc);

alter table public.consent_records enable row level security;
revoke all on public.consent_records from anon, authenticated;
grant select, insert on public.consent_records to service_role;

-- @down
drop table if exists public.consent_records;
