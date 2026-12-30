-- AI chats: many per event, with a context that never fills up
--
-- A person can keep several chats about one thing, go back to any of them, rename, copy, pin and delete them, and rate replies.
-- A chat close to its size limit is summed up: the gateway asks for a summary of the messages it last sent, and later requests start with that summary.
-- Every message stays saved, so the person still sees the whole chat.
--
-- Extends 20261230100000_ai_credits. Owns: ai.summaries, public.ai_list_sessions, public.ai_manage_session.
-- Works with the gateway from before it: that one still hears conversation_full, because it doesn't send can_compact.

-- @up

alter table ai.sessions add column if not exists title text;
alter table ai.sessions add column if not exists pinned boolean not null default false;
-- Reasoning up to this message is left out, because the instructions changed after it.
alter table ai.sessions add column if not exists bare_position integer not null default 0;
alter table ai.messages add column if not exists rating smallint check (rating in (-1, 1));

-- What stands in for every message up to `position`. Only the newest one is sent.
create table if not exists ai.summaries (
  session_id uuid not null references ai.sessions(id) on delete cascade,
  position integer not null,
  content jsonb not null check (jsonb_typeof(content) = 'array'),
  -- The size of a request that holds the instructions and this summary, and nothing else yet.
  tokens integer not null,
  created_at timestamptz not null default now(),
  primary key (session_id, position)
);
alter table ai.summaries enable row level security;
revoke all on ai.summaries from public, anon, authenticated;

alter table ai.steps drop constraint if exists steps_kind_check;
alter table ai.steps add constraint steps_kind_check check (kind in ('chat', 'read', 'compact'));

-- Claude chats stay under 100,000 tokens: a longer prompt costs five times as much on the small model.
update ai.models set max_prompt_tokens = 95000 where provider = 'anthropic' and max_prompt_tokens > 95000;

-- Three bytes a token is high on purpose, because these sizes are ceilings.
create or replace function ai.start_size(p_instructions text, p_tools jsonb) returns integer language sql immutable set search_path = '' as $$
  select ceil((octet_length(p_instructions) + octet_length(p_tools::text)) / 3.0)::integer
$$;

-- How big the next request is before anything new is added: what the provider last counted, plus everything since.
create or replace function ai.prompt_size(p_session uuid) returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(s.prompt_tokens, c.tokens, ai.start_size(s.instructions, s.tools)) + ceil(coalesce((
           select sum(octet_length(m.content::text)) from ai.messages m
            where m.session_id = s.id and m.position > coalesce(s.prompt_position, c.position, 0)
         ), 0) / 3.0)::integer
    from ai.sessions s
    left join lateral (select x.position, x.tokens from ai.summaries x where x.session_id = s.id order by x.position desc limit 1) c on true
   where s.id = p_session
$$;

create or replace function ai.context_state(p_session uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('used', least(ai.prompt_size(s.id), m.max_prompt_tokens), 'limit', m.max_prompt_tokens)
    from ai.sessions s join ai.models m on m.id = s.model_id where s.id = p_session
$$;

-- Whether the chat is in the middle of something: a reply being written, or tool calls nobody has answered yet.
create or replace function ai.mid_reply(p_session uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from ai.steps t where t.session_id = p_session and t.status = 'running' and t.created_at > now() - interval '10 minutes')
      or coalesce((
        select m.role = 'assistant' and m.content @> '[{"type": "tool_use"}]' from ai.messages m where m.session_id = p_session order by m.position desc limit 1
      ), false)
$$;

-- The last message a summary may cover: exactly what the last answered request sent. That request is still cached, and the reply after it keeps its reasoning.
create or replace function ai.summary_end(p_session uuid) returns integer language sql stable security definer set search_path = '' as $$
  select max(m.position) from ai.messages m
   where m.session_id = p_session and m.role = 'user'
     and m.position < (select max(a.position) from ai.messages a where a.session_id = p_session and a.role = 'assistant')
  having max(m.position) > coalesce((select max(c.position) from ai.summaries c where c.session_id = p_session), 0)
$$;

-- Roughly what is left once the older messages are summed up in about 4,000 tokens. No answer when there is nothing to sum up.
create or replace function ai.size_after_summary(p_session uuid) returns integer language sql stable security definer set search_path = '' as $$
  select ai.start_size(s.instructions, s.tools) + 4000 + ceil(coalesce((
           select sum(octet_length(m.content::text)) from ai.messages m where m.session_id = s.id and m.position > e.position
         ), 0) / 3.0)::integer
    from ai.sessions s, ai.summary_end(p_session) as e(position)
   where s.id = p_session and e.position is not null
$$;

-- The messages of a request: the newest summary, then everything after it.
create or replace function ai.thread(p_session uuid, p_until integer default null) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when c.position is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('role', 'assistant', 'content', c.content)) end || coalesce((
    select jsonb_agg(jsonb_build_object('role', m.role, 'content', case
      when m.role = 'assistant' and m.position <= s.bare_position then coalesce((
        select jsonb_agg(block order by ord) from jsonb_array_elements(m.content) with ordinality b(block, ord) where block->>'type' not in ('thinking', 'redacted_thinking')
      ), '[{"type": "text", "text": "(No reply.)"}]'::jsonb)
      else m.content end) order by m.position)
      from ai.messages m
     where m.session_id = s.id and m.position > coalesce(c.position, 0) and (p_until is null or m.position <= p_until)
  ), '[]'::jsonb)
    from ai.sessions s
    left join lateral (select x.position, x.content from ai.summaries x where x.session_id = s.id order by x.position desc limit 1) c on true
   where s.id = p_session
$$;

-- What a chat without a name goes by: the person's own words. What they quoted comes before those, and files and notes after.
create or replace function ai.name_from(p_text text)
returns text language sql immutable set search_path = '' as $$
  select nullif(left(btrim(split_part(regexp_replace(p_text, '^<quote>.*?</quote>', ''), E'\n\n<', 1), E' \n'), 200), '')
$$;

-- Opens a chat: the one named, the latest one, or a new one. The caller is an app server that has already checked the person may edit the subject.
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
  v_used timestamptz;
  v_name text;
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

  delete from ai.sessions s where s.organization_id = v_org and not s.pinned and s.updated_at < now() - interval '90 days';
  -- Chats opened and never used.
  delete from ai.sessions s where s.user_id = v_user and s.updated_at < now() - interval '1 day' and s.id is distinct from (p->>'session_id')::uuid
     and not exists (select 1 from ai.messages m where m.session_id = s.id);

  if p->>'session_id' is not null then
    select * into v_session from ai.sessions s
     where s.id = (p->>'session_id')::uuid and s.user_id = v_user and s.product = p->>'product' and s.subject_id = p->>'subject_id'
       and s.organization_id = v_org and s.project_id = v_project
       for update;
    if v_session.id is null then return jsonb_build_object('error', 'not_found'); end if;
  elsif p->>'resume' = 'true' then
    select * into v_session from ai.sessions s
     where s.user_id = v_user and s.product = p->>'product' and s.subject_id = p->>'subject_id'
       and s.organization_id = v_org and s.project_id = v_project
       and (p->>'model_id' is null or s.model_id = p->>'model_id')
       and exists (select 1 from ai.models m where m.id = s.model_id and m.enabled and p->'keys' ? m.key_name)
     order by s.updated_at desc limit 1 for update;
  end if;

  if v_session.id is not null then
    v_used := v_session.updated_at;
    -- New instructions make older reasoning invalid, so it stays out from here on. In the middle of a reply they wait for the next time.
    if v_session.version is distinct from coalesce(p->>'version', '') and not ai.mid_reply(v_session.id) then
      v_session.version := coalesce(p->>'version', '');
      v_session.instructions := p->>'instructions';
      v_session.tools := coalesce(p->'tools', '[]'::jsonb);
      select coalesce(max(m.position), 0) into v_session.bare_position from ai.messages m where m.session_id = v_session.id;
    end if;
    update ai.sessions s set token_hash = p->>'token_hash', expires_at = v_expires, version = v_session.version, instructions = v_session.instructions,
           tools = v_session.tools, bare_position = v_session.bare_position where s.id = v_session.id;
    -- Reasoning stays on the server; the page only shows what was said and done.
    select coalesce(jsonb_agg(jsonb_build_object('role', m.role, 'content', (
             select coalesce(jsonb_agg(block order by ord), '[]'::jsonb) from jsonb_array_elements(m.content) with ordinality b(block, ord)
              where block->>'type' in ('text', 'tool_use', 'tool_result')
           ), 'at', m.created_at, 'position', m.position, 'rating', m.rating) order by m.position), '[]'::jsonb)
      into v_messages from ai.messages m where m.session_id = v_session.id;
    -- Chats from before names were kept go by their first message.
    select ai.name_from(block->>'text') into v_name from ai.messages m cross join lateral jsonb_array_elements(m.content) block
     where m.session_id = v_session.id and m.role = 'user' and block->>'type' = 'text' order by m.position limit 1;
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
    'messages', v_messages, 'credits', ai.credit_state(v_org), 'title', coalesce(v_session.title, v_name), 'usedAt', v_used, 'context', ai.context_state(v_session.id),
    'summaries', (select coalesce(jsonb_agg(c.position order by c.position), '[]'::jsonb) from ai.summaries c where c.session_id = v_session.id)
  );
end;
$$;

-- Checks a step, reserves its credits and returns everything the gateway needs to call the model. A chat that is too big for it is summed up first.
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
  v_until integer;
begin
  select * into v_session from ai.sessions s where s.token_hash = p->>'token_hash' for update;
  if v_session.id is null or v_session.user_id is distinct from (p->>'user_id')::uuid then return jsonb_build_object('error', 'session_invalid'); end if;
  if v_session.expires_at <= now() then return jsonb_build_object('error', 'session_expired'); end if;
  if not ai.is_member(v_session.organization_id, v_session.user_id) then return jsonb_build_object('error', 'not_allowed'); end if;
  if v_kind not in ('message', 'results', 'continue', 'read', 'compact') or v_request is null then return jsonb_build_object('error', 'bad_request'); end if;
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
    if v_last.position is null then v_session.title := coalesce(v_session.title, nullif(left(btrim(p->>'title'), 80), '')); end if;
  elsif v_kind = 'results' then
    if jsonb_array_length(v_pending) = 0 then return jsonb_build_object('error', 'nothing_to_answer'); end if;
    v_content := v_pending;
  elsif v_kind = 'continue' and coalesce(v_last.role, 'assistant') <> 'user' then
    return jsonb_build_object('error', 'nothing_to_continue');
  elsif v_kind = 'compact' then
    v_until := ai.summary_end(v_session.id);
    if v_until is null then return jsonb_build_object('error', 'nothing_to_compact'); end if;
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
  elsif v_kind = 'compact' then
    -- These messages were sent before, so they fit; the count may include the reply that came after them.
    v_prompt := least(ai.prompt_size(v_session.id), v_model.max_prompt_tokens);
  else
    v_prompt := ai.prompt_size(v_session.id) + ceil(coalesce(octet_length(v_content::text), 0) / 3.0)::integer + 200;
    if v_prompt > v_model.max_prompt_tokens then
      return jsonb_build_object('error', case when p->>'can_compact' = 'true' and ai.size_after_summary(v_session.id)
        + ceil(coalesce(octet_length(v_content::text), 0) / 3.0) + 200 <= v_model.max_prompt_tokens then 'compact_first' else 'conversation_full' end);
    end if;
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
  -- A summary needs room: one that is cut off is no summary at all.
  v_output := least(case when v_kind = 'compact' then 16000 else v_model.max_output_tokens end, floor(((v_state->>'left')::numeric - v_input) / nullif(v_rate, 0)))::integer;
  v_output := coalesce(v_output, v_model.max_output_tokens);
  if (v_state->>'left')::numeric <= 0 or v_output < (case when v_kind = 'compact' then 4000 else 1500 end) then return jsonb_build_object('error', 'no_credits', 'credits', v_state); end if;

  insert into ai.steps (session_id, request_id, organization_id, project_id, product, user_id, model_id, kind, reserved)
  values (v_session.id, v_request, v_session.organization_id, v_session.project_id, v_session.product, v_session.user_id, v_model.id,
          case when v_kind in ('read', 'compact') then v_kind else 'chat' end, ceil((v_input + v_output * v_rate) * 10000) / 10000)
  returning * into v_step;
  if v_content is not null then
    insert into ai.messages (session_id, position, role, content) values (v_session.id, v_position + 1, 'user', v_content);
  end if;
  update ai.sessions s set message_credits = v_session.message_credits, message_steps = v_session.message_steps + case when v_kind = 'compact' then 0 else 1 end,
         pause_at = v_session.pause_at, title = v_session.title, updated_at = now()
   where s.id = v_session.id;

  return jsonb_build_object(
    'stepId', v_step.id, 'sessionId', v_session.id, 'subjectId', v_session.subject_id, 'maxTokens', v_output,
    'model', to_jsonb(v_model), 'instructions', v_session.instructions, 'tools', v_session.tools,
    'messages', case when v_kind <> 'read' then ai.thread(v_session.id, v_until) end, 'until', v_until
  );
end;
$$;

-- Saves the reply or the summary, charges what was used and gives the rest back. Safe to call twice.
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
  v_until integer := (p->>'until')::integer;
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
  if v_step.kind <> 'read' then v_charge := least(v_step.reserved, v_charge); end if;

  perform ai.take_credits(v_step.organization_id, v_charge);
  update ai.steps t set status = v_status, charged = v_charge, cost_usd = v_cost, input_tokens = v_in, cache_read_tokens = v_read,
         cache_write_tokens = v_write, output_tokens = v_out, error = left(p->>'error', 300), finished_at = now()
   where t.id = v_step.id;

  if v_step.session_id is not null then
    if v_step.kind = 'chat' and jsonb_typeof(p->'content') = 'array' and jsonb_array_length(p->'content') > 0 then
      select coalesce(max(m.position), 0) + 1 into v_position from ai.messages m where m.session_id = v_step.session_id;
      insert into ai.messages (session_id, position, role, content) values (v_step.session_id, v_position, 'assistant', p->'content');
    elsif v_step.kind = 'compact' and v_status = 'done' and v_until is not null then
      insert into ai.summaries (session_id, position, content, tokens)
      select s.id, v_until, p->'content', ai.start_size(s.instructions, s.tools) + v_out from ai.sessions s where s.id = v_step.session_id
      on conflict (session_id, position) do nothing;
      -- The last count was for messages that are no longer sent.
      update ai.sessions s set prompt_tokens = null, prompt_position = null where s.id = v_step.session_id;
    end if;
    update ai.sessions s set message_credits = s.message_credits + v_charge, updated_at = now(),
           prompt_tokens = case when v_status = 'done' and v_step.kind = 'chat' and v_position is not null then v_in + v_read + v_write + v_out else s.prompt_tokens end,
           prompt_position = case when v_status = 'done' and v_step.kind = 'chat' and v_position is not null then v_position else s.prompt_position end
     where s.id = v_step.session_id;
  end if;
  return jsonb_build_object('charged', v_charge, 'credits', ai.credit_state(v_step.organization_id), 'position', v_position, 'context', ai.context_state(v_step.session_id));
end;
$$;

-- A person's chats about one thing, newest first. Chats nobody wrote in are left out.
create or replace function public.ai_list_sessions(p jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'title', c.title, 'pinned', c.pinned, 'updatedAt', c.updated_at, 'messages', c.messages, 'model', c.label
         ) order by c.pinned desc, c.updated_at desc), '[]'::jsonb)
    from (
      select s.id, coalesce(s.title, ai.name_from(said.first)) as title, s.pinned, s.updated_at, said.messages, m.label
        from ai.sessions s
        join ai.models m on m.id = s.model_id
        cross join lateral (
          select count(*)::integer as messages, (array_agg(t.text order by x.position))[1] as first
            from ai.messages x cross join lateral (
              select block->>'text' as text from jsonb_array_elements(x.content) block where block->>'type' = 'text' limit 1
            ) t
           where x.session_id = s.id and x.role = 'user'
        ) said
       where s.user_id = (p->>'user_id')::uuid and s.product = p->>'product' and s.subject_id = p->>'subject_id' and s.project_id = (p->>'project_id')::uuid
         and ai.is_member(s.organization_id, s.user_id) and said.messages > 0
       order by s.pinned desc, s.updated_at desc limit 200
    ) c
$$;

-- Everything a person can do with one of their chats: rename, pin, rate, copy, delete.
create or replace function public.ai_manage_session(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_action text := p->>'action';
  v_session ai.sessions;
  v_until integer;
  v_copy uuid;
begin
  select * into v_session from ai.sessions s
   where s.id = (p->>'session_id')::uuid and s.user_id = (p->>'user_id')::uuid and s.product = p->>'product' and s.subject_id = p->>'subject_id'
     for update;
  if v_session.id is null or not ai.is_member(v_session.organization_id, v_session.user_id) then return jsonb_build_object('error', 'not_found'); end if;

  if v_action = 'rename' then
    if btrim(coalesce(p->>'title', '')) = '' then return jsonb_build_object('error', 'bad_request'); end if;
    update ai.sessions s set title = left(btrim(p->>'title'), 80) where s.id = v_session.id;
  elsif v_action = 'pin' then
    update ai.sessions s set pinned = p->>'pinned' = 'true' where s.id = v_session.id;
  elsif v_action = 'rate' then
    update ai.messages m set rating = nullif((p->>'rating')::smallint, 0)
     where m.session_id = v_session.id and m.position = (p->>'position')::integer and m.role = 'assistant';
    if not found then return jsonb_build_object('error', 'not_found'); end if;
  elsif v_action = 'delete' then
    if exists (select 1 from ai.steps t where t.session_id = v_session.id and t.status = 'running' and t.created_at > now() - interval '10 minutes') then
      return jsonb_build_object('error', 'busy');
    end if;
    delete from ai.sessions s where s.id = v_session.id;
  elsif v_action = 'copy' then
    -- Ends at a finished reply, so nothing in the copy is waiting for work the first chat already did.
    select max(m.position) into v_until from ai.messages m
     where m.session_id = v_session.id and m.role = 'assistant' and not m.content @> '[{"type": "tool_use"}]'
       and (p->>'position' is null or m.position <= (p->>'position')::integer);
    if v_until is null then return jsonb_build_object('error', 'nothing_to_copy'); end if;
    insert into ai.sessions (organization_id, project_id, product, subject_id, user_id, model_id, version, instructions, tools, token_hash, expires_at, title, bare_position, prompt_tokens, prompt_position)
    values (v_session.organization_id, v_session.project_id, v_session.product, v_session.subject_id, v_session.user_id, v_session.model_id, v_session.version, v_session.instructions, v_session.tools,
            'copy:' || gen_random_uuid(), now(), nullif(left(btrim(coalesce(p->>'title', v_session.title)), 80), ''), v_session.bare_position,
            case when v_session.prompt_position <= v_until then v_session.prompt_tokens end, case when v_session.prompt_position <= v_until then v_session.prompt_position end)
    returning id into v_copy;
    insert into ai.messages (session_id, position, role, content, created_at)
    select v_copy, m.position, m.role, m.content, m.created_at from ai.messages m where m.session_id = v_session.id and m.position <= v_until;
    insert into ai.summaries (session_id, position, content, tokens, created_at)
    select v_copy, c.position, c.content, c.tokens, c.created_at from ai.summaries c where c.session_id = v_session.id and c.position < v_until;
    return jsonb_build_object('sessionId', v_copy);
  else
    return jsonb_build_object('error', 'bad_request');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on all functions in schema ai from public, anon, authenticated;
revoke all on function public.ai_open_session(jsonb) from public, anon, authenticated;
revoke all on function public.ai_begin_step(jsonb) from public, anon, authenticated;
revoke all on function public.ai_finish_step(jsonb) from public, anon, authenticated;
revoke all on function public.ai_list_sessions(jsonb) from public, anon, authenticated;
revoke all on function public.ai_manage_session(jsonb) from public, anon, authenticated;
grant execute on function public.ai_open_session(jsonb) to service_role;
grant execute on function public.ai_begin_step(jsonb) to service_role;
grant execute on function public.ai_finish_step(jsonb) to service_role;
grant execute on function public.ai_list_sessions(jsonb) to service_role;
grant execute on function public.ai_manage_session(jsonb) to service_role;

-- @down

-- Run the function definitions of 20261230100000_ai_credits again afterwards: they are the ones from before.
drop function if exists public.ai_manage_session(jsonb);
drop function if exists public.ai_list_sessions(jsonb);
drop function if exists ai.name_from(text);
drop function if exists ai.thread(uuid, integer);
drop function if exists ai.size_after_summary(uuid);
drop function if exists ai.summary_end(uuid);
drop function if exists ai.mid_reply(uuid);
drop function if exists ai.context_state(uuid);
drop function if exists ai.prompt_size(uuid);
drop function if exists ai.start_size(text, jsonb);
drop table if exists ai.summaries;
alter table ai.messages drop column if exists rating;
alter table ai.sessions drop column if exists bare_position;
alter table ai.sessions drop column if exists pinned;
alter table ai.sessions drop column if exists title;
