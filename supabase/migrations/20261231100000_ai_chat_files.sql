-- AI chats: pictures and PDFs go to the model as they are
--
-- A message can carry files. The gateway gives each one to the model's provider once and keeps the id it gets back, so every later request sends exactly the same thing.
-- That keeps the provider's cache and the model's reasoning valid. A file no chat holds any more is handed back to the gateway to delete.
--
-- Extends 20261230150000_ai_conversations. Owns: ai.files, ai.file_uses, public.ai_attach_file, public.ai_spent_files.
-- Works with the gateway from before it, which never sends files with a message.

-- @up

create table if not exists ai.files (
  -- Where the browser put it: the session that uploaded it, then a plain file name.
  path text primary key,
  user_id uuid not null,
  model_id text not null references ai.models(id),
  name text not null,
  kind text not null check (kind in ('image', 'pdf')),
  -- What it adds to a request, as the provider counted it.
  tokens integer not null check (tokens >= 0),
  -- The provider's own id. Without one the file stays in our storage, and each request links to it.
  ref text,
  -- Set once the gateway was told to delete it; nothing can use it from then on.
  spent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Which chats hold a file. A copied chat holds the same files as the one it came from.
create table if not exists ai.file_uses (
  path text not null references ai.files(path),
  session_id uuid not null references ai.sessions(id) on delete cascade,
  primary key (path, session_id)
);
create index if not exists file_uses_session_idx on ai.file_uses (session_id);

alter table ai.files enable row level security;
alter table ai.file_uses enable row level security;
revoke all on ai.files, ai.file_uses from public, anon, authenticated;

create or replace function ai.note_file_uses() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into ai.file_uses (path, session_id)
  select distinct block->>'path', new.session_id from jsonb_array_elements(new.content) block where block->>'type' = 'file'
  on conflict do nothing;
  return null;
end;
$$;
drop trigger if exists note_file_uses on ai.messages;
create trigger note_file_uses after insert on ai.messages for each row when (new.content @> '[{"type": "file"}]') execute function ai.note_file_uses();

-- What a message adds to a request: a file as it was counted, the rest at three bytes a token, which is high on purpose.
create or replace function ai.content_size(p_content jsonb) returns integer language sql immutable set search_path = '' as $$
  select (ceil(octet_length(p_content::text) / 3.0)
    + coalesce((select sum((block->>'tokens')::integer) from jsonb_array_elements(p_content) block where block->>'type' = 'file'), 0))::integer
$$;

-- How many files the next request already carries.
create or replace function ai.files_sent(p_session uuid) returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from ai.messages m cross join lateral jsonb_array_elements(m.content) block
   where m.session_id = p_session and block->>'type' = 'file'
     and m.position > coalesce((select max(c.position) from ai.summaries c where c.session_id = p_session), 0)
$$;

-- How big the next request is before anything new is added: what the provider last counted, plus everything since.
create or replace function ai.prompt_size(p_session uuid) returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(s.prompt_tokens, c.tokens, ai.start_size(s.instructions, s.tools)) + coalesce((
           select sum(ai.content_size(m.content)) from ai.messages m
            where m.session_id = s.id and m.position > coalesce(s.prompt_position, c.position, 0)
         ), 0)::integer
    from ai.sessions s
    left join lateral (select x.position, x.tokens from ai.summaries x where x.session_id = s.id order by x.position desc limit 1) c on true
   where s.id = p_session
$$;

-- Roughly what is left once the older messages are summed up in about 4,000 tokens. No answer when there is nothing to sum up.
create or replace function ai.size_after_summary(p_session uuid) returns integer language sql stable security definer set search_path = '' as $$
  select ai.start_size(s.instructions, s.tools) + 4000 + coalesce((
           select sum(ai.content_size(m.content)) from ai.messages m where m.session_id = s.id and m.position > e.position
         ), 0)::integer
    from ai.sessions s, ai.summary_end(p_session) as e(position)
   where s.id = p_session and e.position is not null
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
             select coalesce(jsonb_agg(case when block->>'type' = 'file' then block - 'ref' - 'tokens' else block end order by ord), '[]'::jsonb)
               from jsonb_array_elements(m.content) with ordinality b(block, ord) where block->>'type' in ('text', 'tool_use', 'tool_result', 'file')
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
  v_paths text[];
  v_files jsonb := '[]'::jsonb;
  v_size integer;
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
    if jsonb_typeof(p->'files') = 'array' then
      select array_agg(path) into v_paths from jsonb_array_elements_text(p->'files') path;
      if array_length(v_paths, 1) > 5 then return jsonb_build_object('error', 'bad_request'); end if;
      -- Held until the message is saved, so none of them is cleared away meanwhile.
      perform 1 from ai.files f where f.path = any (v_paths) for share;
      select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('type', 'file', 'path', f.path, 'name', f.name, 'kind', f.kind, 'tokens', f.tokens, 'ref', f.ref)) order by wanted.ord), '[]'::jsonb)
        into v_files
        from unnest(v_paths) with ordinality wanted(path, ord)
        join ai.files f on f.path = wanted.path and f.user_id = v_session.user_id and f.spent_at is null and f.kind = any (v_model.reads)
        join ai.models m on m.id = f.model_id and m.key_name = v_model.key_name;
      if jsonb_array_length(v_files) < coalesce(array_length(v_paths, 1), 0) then return jsonb_build_object('error', 'file_gone'); end if;
    end if;
    -- Answers to tool calls have to come first, and a model sees best when files come before the words about them.
    v_content := v_pending || v_files || jsonb_build_array(jsonb_build_object('type', 'text', 'text', v_text));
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
    v_size := coalesce(ai.content_size(v_content), 0) + 200;
    v_prompt := ai.prompt_size(v_session.id) + v_size;
    if jsonb_array_length(v_files) > 0 and ai.start_size(v_session.instructions, v_session.tools) + v_size > v_model.max_prompt_tokens then
      return jsonb_build_object('error', 'files_too_long');
    end if;
    -- Past 20 pictures in one request, providers refuse the large ones.
    if v_prompt > v_model.max_prompt_tokens or (jsonb_array_length(v_files) > 0 and ai.files_sent(v_session.id) + jsonb_array_length(v_files) > 20) then
      return jsonb_build_object('error', case when p->>'can_compact' = 'true' and ai.size_after_summary(v_session.id) + v_size <= v_model.max_prompt_tokens
        then 'compact_first' else 'conversation_full' end);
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

-- Asked twice for each file: first whether this chat may take it, then, with `keep`, to remember it.
create or replace function public.ai_attach_file(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_session ai.sessions;
  v_model ai.models;
  v_file ai.files;
begin
  select * into v_session from ai.sessions s where s.token_hash = p->>'token_hash';
  if v_session.id is null or v_session.user_id is distinct from (p->>'user_id')::uuid then return jsonb_build_object('error', 'session_invalid'); end if;
  if v_session.expires_at <= now() then return jsonb_build_object('error', 'session_expired'); end if;
  if not ai.is_member(v_session.organization_id, v_session.user_id) then return jsonb_build_object('error', 'not_allowed'); end if;
  select * into v_model from ai.models m where m.id = v_session.model_id and m.enabled and p->'keys' ? m.key_name;
  if v_model.id is null then return jsonb_build_object('error', 'not_configured'); end if;
  if not coalesce(p->>'file_kind' = any (v_model.reads), false) then return jsonb_build_object('error', 'cannot_read_files'); end if;

  if jsonb_typeof(p->'keep') = 'object' then
    insert into ai.files (path, user_id, model_id, name, kind, tokens, ref)
    values (p->>'path', v_session.user_id, v_model.id, p->'keep'->>'name', p->>'file_kind', (p->'keep'->>'tokens')::integer, p->'keep'->>'ref')
    on conflict (path) do nothing;
  end if;
  select * into v_file from ai.files f where f.path = p->>'path';
  if v_file.path is not null then
    if v_file.user_id <> v_session.user_id then return jsonb_build_object('error', 'bad_request'); end if;
    if v_file.spent_at is not null then return jsonb_build_object('error', 'file_gone'); end if;
    return jsonb_build_object('kept', true, 'ref', v_file.ref);
  end if;

  -- Adding a file is free, so this checks what comes after it: a message that can be paid for, and no pile of files nobody sends.
  if (ai.credit_state(v_session.organization_id)->>'left')::numeric <= 0 then return jsonb_build_object('error', 'no_credits'); end if;
  if (select count(*) from ai.files f where f.user_id = v_session.user_id and not exists (select 1 from ai.file_uses u where u.path = f.path)) >= 20 then
    return jsonb_build_object('error', 'too_many_files');
  end if;
  -- One file may fill at most six tenths of a request, so there is room left to work with it.
  return jsonb_build_object('sessionId', v_session.id, 'model', to_jsonb(v_model), 'room', floor(v_model.max_prompt_tokens * 0.6));
end;
$$;

-- Files no chat holds: ten at a time, a day after they came in, so a message waiting to be sent keeps its own. `gone` forgets the ones that are deleted.
create or replace function public.ai_spent_files(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_spent jsonb;
begin
  if jsonb_typeof(p->'gone') = 'array' then
    delete from ai.files f where f.spent_at is not null and f.path in (select jsonb_array_elements_text(p->'gone'));
    return '[]'::jsonb;
  end if;
  with old as (
    select f.path from ai.files f
     where f.created_at < now() - interval '1 day' and (f.spent_at is null or f.spent_at < now() - interval '10 minutes')
       and not exists (select 1 from ai.file_uses u where u.path = f.path)
     order by f.created_at limit 10 for update skip locked
  ), marked as (
    update ai.files f set spent_at = now() from old where f.path = old.path returning f.path, f.ref, f.model_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('path', k.path, 'ref', k.ref, 'model', to_jsonb(m))), '[]'::jsonb) into v_spent
    from marked k join ai.models m on m.id = k.model_id;
  return v_spent;
end;
$$;

revoke all on all functions in schema ai from public, anon, authenticated;
revoke all on function public.ai_open_session(jsonb) from public, anon, authenticated;
revoke all on function public.ai_begin_step(jsonb) from public, anon, authenticated;
revoke all on function public.ai_attach_file(jsonb) from public, anon, authenticated;
revoke all on function public.ai_spent_files(jsonb) from public, anon, authenticated;
grant execute on function public.ai_open_session(jsonb) to service_role;
grant execute on function public.ai_begin_step(jsonb) to service_role;
grant execute on function public.ai_attach_file(jsonb) to service_role;
grant execute on function public.ai_spent_files(jsonb) to service_role;

-- @down

-- Run the function definitions of 20261230150000_ai_conversations again afterwards: they are the ones from before.
-- Chats that hold files keep only their names, and reasoning about them is left out, because it no longer matches.
update ai.sessions s set bare_position = coalesce((select max(m.position) from ai.messages m where m.session_id = s.id), 0)
 where exists (select 1 from ai.file_uses u where u.session_id = s.id);
update ai.messages m set content = (
         select jsonb_agg(case when block->>'type' = 'file' then jsonb_build_object('type', 'text', 'text', '[' || (block->>'name') || ']') else block end order by ord)
           from jsonb_array_elements(m.content) with ordinality b(block, ord)
       ) where m.content @> '[{"type": "file"}]';
drop trigger if exists note_file_uses on ai.messages;
drop function if exists public.ai_spent_files(jsonb);
drop function if exists public.ai_attach_file(jsonb);
drop function if exists ai.note_file_uses();
drop function if exists ai.files_sent(uuid);
drop table if exists ai.file_uses;
drop table if exists ai.files;
