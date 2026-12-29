-- AI credits, sessions and usage
--
-- Counts the AI credits every plan sells, and holds the conversations the ai-gateway edge function runs.
-- One credit is one US cent; usage is charged at twice what the provider charges us (ai.credits_per_usd).
--
-- * Tables live in the private schema `ai`, which the Data API doesn't expose.
-- * Every write goes through a function only service_role may run. Members read their own balance with ai_credits().
-- * A step reserves the most it could cost, then settles what it used, so two tabs can't spend the same credits.
-- * Lock order is always session, account, step.
--
-- Owns: schema ai, the private storage bucket ai-material, public.ai_open_session, ai_session_owner, ai_begin_step, ai_finish_step, ai_add_topup, ai_return_topup, ai_credits.
-- Relies on: public.organizations, organization_users, organization_project, pricing_versions, is_org_member().

-- @up

create schema if not exists ai;
revoke all on schema ai from public, anon, authenticated;

create table if not exists ai.models (
  id text primary key,
  label text not null,
  provider text not null check (provider in ('anthropic', 'openai')),
  base_url text not null constraint models_base_url_https check (base_url like 'https://%'),
  model text not null,
  -- The name of the edge function secret that holds the key, never the key. The prefix keeps other secrets out of reach.
  key_name text not null check (key_name ~ '^AI_KEY_[A-Z0-9_]+$'),
  -- US dollars per million tokens.
  input_price numeric not null check (input_price >= 0),
  cache_write_price numeric not null check (cache_write_price >= 0),
  cache_read_price numeric not null check (cache_read_price >= 0),
  output_price numeric not null check (output_price >= 0),
  -- Some providers charge more for the whole request once its prompt passes a size.
  long_prompt_tokens integer,
  long_prompt_multiplier numeric not null default 1 check (long_prompt_multiplier >= 1),
  max_prompt_tokens integer not null default 180000,
  max_output_tokens integer not null default 8000,
  -- Kinds of file it can read: image, pdf.
  reads text[] not null default '{}',
  options jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  sort integer not null default 100
);

create table if not exists ai.sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  product text not null,
  subject_id text not null,
  user_id uuid not null,
  model_id text not null references ai.models(id),
  version text not null default '',
  instructions text not null,
  tools jsonb not null default '[]'::jsonb,
  token_hash text not null unique,
  expires_at timestamptz not null,
  -- Spent since the person's last message, and where the next pause is.
  message_credits numeric(14,4) not null default 0,
  message_steps integer not null default 0,
  pause_at numeric(14,4) not null default 25,
  -- What the provider last counted, and the last message it counted.
  prompt_tokens integer,
  prompt_position integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sessions_subject_idx on ai.sessions (user_id, product, subject_id, updated_at desc);
create index if not exists sessions_organization_idx on ai.sessions (organization_id, updated_at);

create table if not exists ai.messages (
  session_id uuid not null references ai.sessions(id) on delete cascade,
  position integer not null,
  role text not null check (role in ('user', 'assistant')),
  content jsonb not null check (jsonb_typeof(content) = 'array'),
  created_at timestamptz not null default now(),
  primary key (session_id, position)
);

create table if not exists ai.steps (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references ai.sessions(id) on delete set null,
  request_id uuid not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  product text not null,
  user_id uuid not null,
  model_id text not null references ai.models(id),
  kind text not null check (kind in ('chat', 'read')),
  status text not null default 'running' check (status in ('running', 'done', 'stopped', 'failed', 'released')),
  reserved numeric(14,4) not null,
  charged numeric(14,4) not null default 0,
  input_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(14,6) not null default 0,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (session_id, request_id)
);
create index if not exists steps_organization_idx on ai.steps (organization_id, created_at desc);
create index if not exists steps_running_idx on ai.steps (organization_id, created_at) where status = 'running';

-- One row per organization, locked while credits move.
create table if not exists ai.accounts (
  organization_id uuid primary key references public.organizations(id) on delete cascade
);

-- Plan credits used in one month. The allowance isn't stored, so a plan change counts at once.
create table if not exists ai.balances (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  period_end timestamptz not null,
  used numeric(14,4) not null default 0 check (used >= 0),
  primary key (organization_id, period_end)
);

-- Credits outside the monthly allowance: packs bought, and the one-off amount on Free and trials.
create table if not exists ai.grants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('free', 'topup')),
  credits numeric(14,4) not null check (credits > 0),
  remaining numeric(14,4) not null check (remaining >= 0),
  -- Taken back after a refund or a dispute.
  returned numeric(14,4) not null default 0 check (returned >= 0),
  owner_id uuid,
  payment_ref text unique,
  bought_by uuid,
  created_at timestamptz not null default now(),
  check (remaining + returned <= credits),
  check ((kind = 'free') = (owner_id is not null)),
  check ((kind = 'topup') = (payment_ref is not null))
);
create index if not exists grants_organization_idx on ai.grants (organization_id, created_at);
-- One free grant per owner account, so another organization gives no more.
create unique index if not exists grants_one_free_per_owner on ai.grants (owner_id) where kind = 'free';

alter table ai.models enable row level security;
alter table ai.sessions enable row level security;
alter table ai.messages enable row level security;
alter table ai.steps enable row level security;
alter table ai.accounts enable row level security;
alter table ai.balances enable row level security;
alter table ai.grants enable row level security;
revoke all on all tables in schema ai from public, anon, authenticated;

-- Prices from the providers' pages on 2026-12-29 and 2026-12-30; DeepSeek's are its peak-hour prices.
insert into ai.models (id, label, provider, base_url, model, key_name, input_price, cache_write_price, cache_read_price, output_price, long_prompt_tokens, long_prompt_multiplier, max_prompt_tokens, reads, options, sort) values
  ('claude-haiku', 'Claude Haiku 5.5', 'anthropic', 'https://api.anthropic.com', 'claude-haiku-5-5', 'AI_KEY_ANTHROPIC', 0.10, 0.125, 0.01, 0.50, 100000, 5, 95000, '{image,pdf}', '{"effort":"medium"}', 10),
  ('deepseek-flash', 'DeepSeek Flash', 'openai', 'https://api.deepseek.com', 'deepseek-flash', 'AI_KEY_DEEPSEEK', 0.30, 0.30, 0.006, 1.20, null, 1, 180000, '{image}', '{}', 20),
  ('claude-sonnet', 'Claude Sonnet 5.6', 'anthropic', 'https://api.anthropic.com', 'claude-sonnet-5-6', 'AI_KEY_ANTHROPIC', 2, 2.50, 0.10, 10, null, 1, 180000, '{image,pdf}', '{"effort":"medium","fallbacks":true}', 30),
  ('claude-opus', 'Claude Opus 5.6', 'anthropic', 'https://api.anthropic.com', 'claude-opus-5-6', 'AI_KEY_ANTHROPIC', 4, 5, 0.20, 20, null, 1, 180000, '{image,pdf}', '{"effort":"medium","fallbacks":true}', 40)
on conflict (id) do nothing;

-- Twice our cost, at one cent a credit.
create or replace function ai.credits_per_usd() returns numeric language sql immutable set search_path = '' as $$ select 200::numeric $$;

create or replace function ai.num(p_value jsonb) returns numeric language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_value) = 'number' then (p_value #>> '{}')::numeric end
$$;

-- The same people public.is_org_member accepts, for a person named by the caller.
create or replace function ai.is_member(p_org uuid, p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (
    select 1 from public.organizations o
     where o.id = p_org and o.deleted_at is null and (
       p_user in (o.owner, o.created_by)
       or (jsonb_typeof(o.metadata->'members') = 'array' and (o.metadata->'members') ? p_user::text)
       or exists (select 1 from public.organization_users ou where ou.organization = o.id and ou."user" = p_user)
     )
  )
$$;

-- What an organization's plan gives this month. Mirrors getOrgEntitlements in lib/billing/entitlements.js.
create or replace function ai.plan_state(p_org uuid)
returns table (active boolean, one_off boolean, allowance numeric, period_end timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_sub jsonb;
  v_config jsonb;
  v_key text;
  v_end timestamptz;
  v_live numeric;
  v_sold numeric;
  v_months integer := 0;
begin
  select o.metadata->'subscription' into v_sub from public.organizations o where o.id = p_org and o.deleted_at is null;
  v_key := v_sub->>'planKey';
  if v_key is null or coalesce(v_sub->>'status', '') not in ('active', 'trialing') then
    return query select false, false, 0::numeric, null::timestamptz;
    return;
  end if;

  if v_key <> 'beta' then
    v_end := coalesce(
      (v_sub->>'currentPeriodEnd')::timestamptz,
      (v_sub->>'updatedAt')::timestamptz + case when v_sub->>'billingInterval' = 'year' then interval '365 days' else interval '30 days' end
    );
    if v_end <= now() then
      return query select false, false, 0::numeric, null::timestamptz;
      return;
    end if;
  end if;

  select pv.config into v_config from public.pricing_versions pv order by pv.created_at desc limit 1;

  -- Free and trials get the Free plan's amount once, held as a grant.
  if v_key = 'beta' or v_sub->>'status' = 'trialing' then
    return query select true, true, coalesce(ai.num(v_config->'betaPlan'->'aiAllowance'), 25), null::timestamptz;
    return;
  end if;

  select ai.num(plan->'aiAllowance') into v_live
    from jsonb_array_elements(case when jsonb_typeof(v_config->'plans') = 'array' then v_config->'plans' else '[]'::jsonb end) plan
   where plan->>'id' = v_key limit 1;
  v_live := coalesce(v_live, case v_key when 'basic' then 250 when 'plus' then 1000 when 'pro' then 2000 else 0 end);
  -- Plans bought before snapshots existed were sold with these amounts.
  v_sold := coalesce(ai.num(v_sub->'planSnapshot'->'aiAllowance'), case v_key when 'basic' then 50 when 'plus' then 200 when 'pro' then 300 else 0 end);

  if v_end is null then
    v_end := date_trunc('month', now()) + interval '1 month';
  -- A yearly plan refills monthly: months are counted back from its end, so it is always the same day. A monthly plan is one allowance.
  elsif v_sub->>'billingInterval' = 'year' then
    while v_end - make_interval(months => v_months + 1) > now() loop
      v_months := v_months + 1;
    end loop;
    v_end := v_end - make_interval(months => v_months);
  end if;

  return query select true, false,
    greatest(v_live, v_sold) + greatest(0, coalesce(ai.num(v_sub->'metrics'->'aiCredits'), v_sold) - v_sold),
    v_end;
end;
$$;

-- The balance as the apps show it. An unclaimed free grant counts, so the first look shows what is really there.
create or replace function ai.credit_state(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_plan record;
  v_used numeric := 0;
  v_extra numeric := 0;
  v_reserved numeric := 0;
  v_allowance numeric := 0;
  v_owner uuid;
begin
  select * into v_plan from ai.plan_state(p_org);
  if not v_plan.active then
    return jsonb_build_object('active', false, 'allowance', 0, 'used', 0, 'extra', 0, 'left', 0, 'resetsAt', null);
  end if;
  select coalesce(sum(g.remaining), 0) into v_extra from ai.grants g where g.organization_id = p_org;
  -- A step older than ten minutes was never finished, so what it reserved is free again.
  select coalesce(sum(t.reserved), 0) into v_reserved from ai.steps t
   where t.organization_id = p_org and t.status = 'running' and t.created_at > now() - interval '10 minutes';
  if v_plan.one_off then
    -- Without an owner there is nobody to grant it to.
    select coalesce(o.owner, o.created_by) into v_owner from public.organizations o where o.id = p_org;
    if v_owner is not null and not exists (select 1 from ai.grants g where g.kind = 'free' and g.owner_id = v_owner) then
      v_extra := v_extra + v_plan.allowance;
    end if;
  else
    v_allowance := v_plan.allowance;
    select coalesce(max(b.used), 0) into v_used from ai.balances b where b.organization_id = p_org and b.period_end = v_plan.period_end;
  end if;
  return jsonb_build_object(
    'active', true, 'allowance', v_allowance, 'used', least(v_used, v_allowance), 'extra', v_extra,
    'left', greatest(0, greatest(0, v_allowance - v_used) + v_extra - v_reserved),
    'resetsAt', v_plan.period_end
  );
end;
$$;

-- Takes credits from the plan first, then from grants, oldest first. The account row must be locked.
create or replace function ai.take_credits(p_org uuid, p_credits numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_plan record;
  v_due numeric := p_credits;
  v_part numeric;
  v_grant record;
begin
  if v_due <= 0 then return; end if;
  select * into v_plan from ai.plan_state(p_org);
  if v_plan.active and not v_plan.one_off then
    insert into ai.balances (organization_id, period_end) values (p_org, v_plan.period_end) on conflict do nothing;
    select least(v_due, greatest(0, v_plan.allowance - b.used)) into v_part
      from ai.balances b where b.organization_id = p_org and b.period_end = v_plan.period_end;
    update ai.balances b set used = b.used + v_part where b.organization_id = p_org and b.period_end = v_plan.period_end;
    v_due := v_due - v_part;
  end if;
  for v_grant in select g.id, g.remaining from ai.grants g where g.organization_id = p_org and g.remaining > 0 order by g.created_at, g.id for update loop
    exit when v_due <= 0;
    v_part := least(v_due, v_grant.remaining);
    update ai.grants g set remaining = g.remaining - v_part where g.id = v_grant.id;
    v_due := v_due - v_part;
  end loop;
end;
$$;

-- Answers every open tool call in an assistant message. One without a result is reported as not run, so the conversation stays valid.
create or replace function ai.tool_results(p_last jsonb, p_results jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(
    jsonb_strip_nulls(jsonb_build_object(
      'type', 'tool_result',
      'tool_use_id', call->>'id',
      'content', coalesce(left(given->>'content', 60000), 'This did not run.'),
      'is_error', case when given is null or given->>'is_error' = 'true' then true end
    )) order by ord), '[]'::jsonb)
  from jsonb_array_elements(p_last) with ordinality as calls(call, ord)
  left join lateral (
    select r as given from jsonb_array_elements(case when jsonb_typeof(p_results) = 'array' then p_results else '[]'::jsonb end) r
     where r->>'id' = call->>'id' limit 1
  ) match on true
  where call->>'type' = 'tool_use'
$$;

-- Opens or resumes a conversation. The caller is an app server that has already checked the person may edit the subject.
create or replace function public.ai_open_session(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (p->>'user_id')::uuid;
  v_project uuid := (p->>'project_id')::uuid;
  v_orgs uuid[];
  v_org uuid;
  v_model ai.models;
  v_session ai.sessions;
  v_expires timestamptz := now() + interval '30 minutes';
  v_messages jsonb := '[]'::jsonb;
begin
  select array_agg(distinct op.organisition) into v_orgs
    from public.organization_project op join public.organizations o on o.id = op.organisition and o.deleted_at is null
   where op.project = v_project;
  if v_orgs is null then return jsonb_build_object('error', 'no_organization'); end if;
  if array_length(v_orgs, 1) > 1 then return jsonb_build_object('error', 'many_organizations'); end if;
  v_org := v_orgs[1];
  if not ai.is_member(v_org, v_user) then return jsonb_build_object('error', 'not_allowed'); end if;

  select * into v_model from ai.models m
   where m.enabled and p->'keys' ? m.key_name and (p->>'model_id' is null or m.id = p->>'model_id')
   order by m.sort limit 1;
  if v_model.id is null then return jsonb_build_object('error', 'not_configured', 'credits', ai.credit_state(v_org)); end if;

  delete from ai.sessions s where s.organization_id = v_org and s.updated_at < now() - interval '90 days';

  if p->>'resume' = 'true' then
    select * into v_session from ai.sessions s
     where s.user_id = v_user and s.product = p->>'product' and s.subject_id = p->>'subject_id'
       and s.organization_id = v_org and s.project_id = v_project and s.version = coalesce(p->>'version', '')
       and (p->>'model_id' is null or s.model_id = p->>'model_id')
       and exists (select 1 from ai.models m where m.id = s.model_id and m.enabled and p->'keys' ? m.key_name)
     order by s.updated_at desc limit 1 for update;
  end if;

  if v_session.id is not null then
    update ai.sessions s set token_hash = p->>'token_hash', expires_at = v_expires where s.id = v_session.id;
    -- Reasoning stays on the server; the page only shows what was said and done.
    select coalesce(jsonb_agg(jsonb_build_object('role', m.role, 'content', (
             select coalesce(jsonb_agg(block order by ord), '[]'::jsonb) from jsonb_array_elements(m.content) with ordinality b(block, ord)
              where block->>'type' in ('text', 'tool_use', 'tool_result')
           ), 'at', m.created_at) order by m.position), '[]'::jsonb)
      into v_messages from ai.messages m where m.session_id = v_session.id;
    select * into v_model from ai.models m where m.id = v_session.model_id;
  else
    insert into ai.sessions (organization_id, project_id, product, subject_id, user_id, model_id, version, instructions, tools, token_hash, expires_at)
    values (v_org, v_project, p->>'product', p->>'subject_id', v_user, v_model.id, coalesce(p->>'version', ''), p->>'instructions', coalesce(p->'tools', '[]'::jsonb), p->>'token_hash', v_expires)
    returning * into v_session;
  end if;

  return jsonb_build_object(
    'sessionId', v_session.id, 'organizationId', v_org, 'expiresAt', v_expires,
    'model', jsonb_build_object('id', v_model.id, 'label', v_model.label),
    'models', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'label', m.label, 'price', m.output_price) order by m.sort), '[]'::jsonb)
                 from ai.models m where m.enabled and p->'keys' ? m.key_name),
    'messages', v_messages, 'credits', ai.credit_state(v_org)
  );
end;
$$;

-- Whether a conversation belongs to this person, for an app server that acts on it. Only its token expires, so how old it is doesn't matter here.
create or replace function public.ai_session_owner(p_session uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from ai.sessions s
     where s.id = p_session and s.user_id = p_user and ai.is_member(s.organization_id, p_user)
  )
$$;

-- Checks a step, reserves its credits and returns everything the gateway needs to call the model.
create or replace function public.ai_begin_step(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := p->>'kind';
  v_request uuid := (p->>'request_id')::uuid;
  v_text text := btrim(coalesce(p->>'text', ''));
  v_session ai.sessions;
  v_model ai.models;
  v_step ai.steps;
  v_position integer;
  v_last ai.messages;
  v_pending jsonb := '[]'::jsonb;
  v_content jsonb;
  v_state jsonb;
  v_prompt integer;
  v_factor numeric := 1;
  v_input numeric;
  v_rate numeric;
  v_output integer;
  v_owner uuid;
  v_plan record;
  v_messages jsonb;
begin
  select * into v_session from ai.sessions s where s.token_hash = p->>'token_hash' for update;
  if v_session.id is null or v_session.user_id is distinct from (p->>'user_id')::uuid then return jsonb_build_object('error', 'session_invalid'); end if;
  if v_session.expires_at <= now() then return jsonb_build_object('error', 'session_expired'); end if;
  if not ai.is_member(v_session.organization_id, v_session.user_id) then return jsonb_build_object('error', 'not_allowed'); end if;
  if v_kind not in ('message', 'results', 'continue', 'read') or v_request is null then return jsonb_build_object('error', 'bad_request'); end if;
  if exists (select 1 from ai.steps t where t.session_id = v_session.id and t.request_id = v_request) then return jsonb_build_object('error', 'duplicate'); end if;

  insert into ai.accounts (organization_id) values (v_session.organization_id) on conflict do nothing;
  perform 1 from ai.accounts a where a.organization_id = v_session.organization_id for update;

  -- A step nobody finished is closed after ten minutes, so its conversation isn't busy for ever.
  update ai.steps t set status = 'released', finished_at = now()
   where t.organization_id = v_session.organization_id and t.status = 'running' and t.created_at <= now() - interval '10 minutes';
  if exists (select 1 from ai.steps t where t.session_id = v_session.id and t.status = 'running') then return jsonb_build_object('error', 'busy'); end if;

  select * into v_model from ai.models m
   where m.enabled and p->'keys' ? m.key_name and (case when v_kind = 'read' then p->>'file_kind' = any (m.reads) else m.id = v_session.model_id end)
   -- Files are read by the cheapest model that can.
   order by m.sort limit 1;
  if v_model.id is null then return jsonb_build_object('error', case when v_kind = 'read' then 'cannot_read_files' else 'not_configured' end); end if;

  select * into v_last from ai.messages m where m.session_id = v_session.id order by m.position desc limit 1;
  v_position := coalesce(v_last.position, 0);
  if v_last.role = 'assistant' then v_pending := ai.tool_results(v_last.content, p->'results'); end if;

  if v_kind = 'message' then
    if v_text = '' or length(v_text) > 20000 then return jsonb_build_object('error', 'bad_request'); end if;
    v_content := v_pending || jsonb_build_array(jsonb_build_object('type', 'text', 'text', v_text));
    v_session.message_credits := 0;
    v_session.message_steps := 0;
    v_session.pause_at := 25;
  elsif v_kind = 'results' then
    if jsonb_array_length(v_pending) = 0 then return jsonb_build_object('error', 'nothing_to_answer'); end if;
    v_content := v_pending;
  elsif v_kind = 'continue' and coalesce(v_last.role, 'assistant') <> 'user' then
    return jsonb_build_object('error', 'nothing_to_continue');
  end if;

  -- Reading a file is one call the person asked for, so the limits on long runs don't apply to it.
  if v_kind in ('results', 'continue') then
    if v_session.message_steps >= 40 then return jsonb_build_object('error', 'too_many_steps'); end if;
    if v_session.message_credits >= v_session.pause_at then
      if p->>'confirm' is distinct from 'true' then return jsonb_build_object('error', 'confirm_spend', 'spent', v_session.message_credits); end if;
      v_session.pause_at := v_session.message_credits + 25;
    end if;
  end if;

  -- What the provider counted last time, plus three bytes a token for everything since: high on purpose, because it is a ceiling.
  if v_kind = 'read' then
    v_prompt := least(greatest(coalesce((p->>'prompt_tokens')::integer, 0), 2000), v_model.max_prompt_tokens);
  else
    v_prompt := coalesce(v_session.prompt_tokens, ceil((octet_length(v_session.instructions) + octet_length(v_session.tools::text)) / 3.0)::integer)
      + ceil((coalesce(octet_length(v_content::text), 0) + coalesce((
          select sum(octet_length(m.content::text)) from ai.messages m where m.session_id = v_session.id and m.position > coalesce(v_session.prompt_position, 0)
        ), 0)) / 3.0)::integer + 200;
    if v_prompt > v_model.max_prompt_tokens then return jsonb_build_object('error', 'conversation_full'); end if;
  end if;
  if v_prompt > v_model.long_prompt_tokens then v_factor := v_model.long_prompt_multiplier; end if;

  select * into v_plan from ai.plan_state(v_session.organization_id);
  if v_plan.active and v_plan.one_off then
    select coalesce(o.owner, o.created_by) into v_owner from public.organizations o where o.id = v_session.organization_id;
    if v_owner is not null and v_plan.allowance > 0 then
      insert into ai.grants (organization_id, kind, credits, remaining, owner_id)
      values (v_session.organization_id, 'free', v_plan.allowance, v_plan.allowance, v_owner)
      on conflict (owner_id) where kind = 'free' do nothing;
    end if;
  end if;

  v_state := ai.credit_state(v_session.organization_id);
  v_input := v_prompt * greatest(v_model.input_price, v_model.cache_write_price) * v_factor / 1000000 * ai.credits_per_usd();
  v_rate := v_model.output_price * v_factor / 1000000 * ai.credits_per_usd();
  v_output := least(v_model.max_output_tokens, floor(((v_state->>'left')::numeric - v_input) / nullif(v_rate, 0)))::integer;
  v_output := coalesce(v_output, v_model.max_output_tokens);
  if (v_state->>'left')::numeric <= 0 or v_output < 1500 then return jsonb_build_object('error', 'no_credits', 'credits', v_state); end if;

  insert into ai.steps (session_id, request_id, organization_id, project_id, product, user_id, model_id, kind, reserved)
  values (v_session.id, v_request, v_session.organization_id, v_session.project_id, v_session.product, v_session.user_id, v_model.id,
          case when v_kind = 'read' then 'read' else 'chat' end, ceil((v_input + v_output * v_rate) * 10000) / 10000)
  returning * into v_step;
  if v_content is not null then
    insert into ai.messages (session_id, position, role, content) values (v_session.id, v_position + 1, 'user', v_content);
  end if;
  update ai.sessions s set message_credits = v_session.message_credits, message_steps = v_session.message_steps + 1, pause_at = v_session.pause_at, updated_at = now()
   where s.id = v_session.id;

  if v_kind <> 'read' then
    select jsonb_agg(jsonb_build_object('role', m.role, 'content', m.content) order by m.position) into v_messages from ai.messages m where m.session_id = v_session.id;
  end if;
  return jsonb_build_object(
    'stepId', v_step.id, 'sessionId', v_session.id, 'subjectId', v_session.subject_id, 'maxTokens', v_output,
    'model', to_jsonb(v_model), 'instructions', v_session.instructions, 'tools', v_session.tools, 'messages', v_messages
  );
end;
$$;

-- Saves the reply, charges what was used and gives the rest back. Safe to call twice.
create or replace function public.ai_finish_step(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_step ai.steps;
  v_model ai.models;
  v_status text := p->>'status';
  v_in integer := greatest(0, coalesce((p->'tokens'->>'input')::integer, 0));
  v_read integer := greatest(0, coalesce((p->'tokens'->>'cacheRead')::integer, 0));
  v_write integer := greatest(0, coalesce((p->'tokens'->>'cacheWrite')::integer, 0));
  v_out integer := greatest(0, coalesce((p->'tokens'->>'output')::integer, 0));
  v_factor numeric := 1;
  v_cost numeric;
  v_charge numeric := 0;
  v_position integer;
begin
  if v_status not in ('done', 'stopped', 'failed') then return jsonb_build_object('error', 'bad_request'); end if;
  select * into v_step from ai.steps t where t.id = (p->>'step_id')::uuid;
  if v_step.id is null then return jsonb_build_object('error', 'not_found'); end if;
  perform 1 from ai.sessions s where s.id = v_step.session_id for update;
  perform 1 from ai.accounts a where a.organization_id = v_step.organization_id for update;
  select * into v_step from ai.steps t where t.id = v_step.id for update;
  if v_step.status <> 'running' then
    return jsonb_build_object('charged', v_step.charged, 'credits', ai.credit_state(v_step.organization_id), 'repeated', true);
  end if;

  select * into v_model from ai.models m where m.id = v_step.model_id;
  if v_in + v_read + v_write > v_model.long_prompt_tokens then v_factor := v_model.long_prompt_multiplier; end if;
  v_cost := (v_in * v_model.input_price + v_read * v_model.cache_read_price + v_write * v_model.cache_write_price + v_out * v_model.output_price) * v_factor / 1000000;
  if v_status <> 'failed' then v_charge := round(v_cost * ai.credits_per_usd(), 4); end if;
  -- A file's size is only guessed beforehand, so reading one is charged as it was; a chat never costs more than it reserved.
  if v_step.kind = 'chat' then v_charge := least(v_step.reserved, v_charge); end if;

  perform ai.take_credits(v_step.organization_id, v_charge);
  update ai.steps t set status = v_status, charged = v_charge, cost_usd = v_cost, input_tokens = v_in, cache_read_tokens = v_read,
         cache_write_tokens = v_write, output_tokens = v_out, error = left(p->>'error', 300), finished_at = now()
   where t.id = v_step.id;

  if v_step.session_id is not null then
    if v_step.kind = 'chat' and jsonb_typeof(p->'content') = 'array' and jsonb_array_length(p->'content') > 0 then
      select coalesce(max(m.position), 0) + 1 into v_position from ai.messages m where m.session_id = v_step.session_id;
      insert into ai.messages (session_id, position, role, content) values (v_step.session_id, v_position, 'assistant', p->'content');
    end if;
    update ai.sessions s set message_credits = s.message_credits + v_charge, updated_at = now(),
           prompt_tokens = case when v_status = 'done' and v_step.kind = 'chat' and v_position is not null then v_in + v_read + v_write + v_out else s.prompt_tokens end,
           prompt_position = case when v_status = 'done' and v_step.kind = 'chat' and v_position is not null then v_position else s.prompt_position end
     where s.id = v_step.session_id;
  end if;
  return jsonb_build_object('charged', v_charge, 'credits', ai.credit_state(v_step.organization_id));
end;
$$;

-- Adds a paid pack once per payment, however often Stripe or the success page reports it.
create or replace function public.ai_add_topup(p_org uuid, p_credits numeric, p_payment_ref text, p_user uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into ai.grants (organization_id, kind, credits, remaining, payment_ref, bought_by)
  values (p_org, 'topup', p_credits, p_credits, p_payment_ref, p_user)
  on conflict (payment_ref) do nothing;
  return exists (select 1 from ai.grants g where g.payment_ref = p_payment_ref);
end;
$$;

-- Sets how much of a pack has been refunded or is disputed, from 0 to 1, and moves its credits to match. Safe to repeat.
-- Credits already used can't be taken, and a smaller share gives back only what was. Answers with what is taken now, or null when there is no such pack.
create or replace function public.ai_return_topup(p_payment_ref text, p_share numeric)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  v_grant ai.grants;
  v_change numeric;
begin
  if p_share is null or p_share not between 0 and 1 then raise exception 'the share must be from 0 to 1'; end if;
  select * into v_grant from ai.grants g where g.payment_ref = p_payment_ref;
  if v_grant.id is null then return null; end if;
  insert into ai.accounts (organization_id) values (v_grant.organization_id) on conflict do nothing;
  perform 1 from ai.accounts a where a.organization_id = v_grant.organization_id for update;
  select * into v_grant from ai.grants g where g.id = v_grant.id for update;
  v_change := least(round(v_grant.credits * p_share, 4) - v_grant.returned, v_grant.remaining);
  update ai.grants g set remaining = g.remaining - v_change, returned = g.returned + v_change where g.id = v_grant.id;
  return v_grant.returned + v_change;
end;
$$;

-- A member's view of the balance, with the last 30 days by app.
create or replace function public.ai_credits(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_org_member(p_org) then return null; end if;
  return ai.credit_state(p_org) || jsonb_build_object('recent', (
    select coalesce(jsonb_agg(jsonb_build_object('product', r.product, 'credits', r.credits) order by r.credits desc), '[]'::jsonb)
      from (select t.product, sum(t.charged) as credits from ai.steps t
             where t.organization_id = p_org and t.created_at > now() - interval '30 days' and t.charged > 0 group by t.product) r
  ));
end;
$$;

-- Posters and documents wait here for the few seconds it takes to read them; only service_role reaches the bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-material', 'ai-material', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do nothing;

revoke all on all functions in schema ai from public, anon, authenticated;
revoke all on function public.ai_open_session(jsonb) from public, anon, authenticated;
revoke all on function public.ai_session_owner(uuid, uuid) from public, anon, authenticated;
revoke all on function public.ai_begin_step(jsonb) from public, anon, authenticated;
revoke all on function public.ai_finish_step(jsonb) from public, anon, authenticated;
revoke all on function public.ai_add_topup(uuid, numeric, text, uuid) from public, anon, authenticated;
revoke all on function public.ai_return_topup(text, numeric) from public, anon, authenticated;
revoke all on function public.ai_credits(uuid) from public, anon;
grant execute on function public.ai_open_session(jsonb) to service_role;
grant execute on function public.ai_session_owner(uuid, uuid) to service_role;
grant execute on function public.ai_begin_step(jsonb) to service_role;
grant execute on function public.ai_finish_step(jsonb) to service_role;
grant execute on function public.ai_add_topup(uuid, numeric, text, uuid) to service_role;
grant execute on function public.ai_return_topup(text, numeric) to service_role;
grant execute on function public.ai_credits(uuid) to authenticated;

-- @down

-- Bought credits live in ai.grants: export that table before running this if any pack has been sold.
drop function if exists public.ai_credits(uuid);
drop function if exists public.ai_return_topup(text, numeric);
drop function if exists public.ai_add_topup(uuid, numeric, text, uuid);
drop function if exists public.ai_finish_step(jsonb);
drop function if exists public.ai_begin_step(jsonb);
drop function if exists public.ai_session_owner(uuid, uuid);
drop function if exists public.ai_open_session(jsonb);
drop schema if exists ai cascade;
-- The ai-material bucket stays: Supabase refuses to drop buckets from SQL. Delete it from the dashboard if needed.
