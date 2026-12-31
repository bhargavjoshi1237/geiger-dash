// A real Postgres in memory with the credits migration, plus pretend AI providers on localhost.
import { PGlite } from "npm:@electric-sql/pglite@0.3.14";

export const OWNER = "00000000-0000-0000-0000-0000000000a1";
export const OUTSIDER = "00000000-0000-0000-0000-0000000000a2";
export const ORG = "00000000-0000-0000-0000-0000000000b1";
export const PROJECT = "00000000-0000-0000-0000-0000000000c1";

const BASE = `
create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table public.organizations (id uuid primary key, owner uuid, created_by uuid, metadata jsonb default '{}', deleted_at timestamptz);
create table public.organization_users (organization uuid, "user" uuid, role text);
create table public.organization_project (project uuid, organisition uuid);
create table public.pricing_versions (id uuid default gen_random_uuid(), config jsonb, created_at timestamptz default now());
`;

const migration = (name) => Deno.readTextFile(new URL(`../../migrations/${name}.sql`, import.meta.url));

export async function database() {
  const db = new PGlite();
  await db.exec(BASE);
  // The real membership rule, from the migration that owns it.
  const [isOrgMember] = (await migration("20261223080230_org_admins_transfer_leave_delete")).match(/create or replace function public\.is_org_member[\s\S]*?\$\$;/);
  await db.exec(isOrgMember);
  const downs = [];
  for (const name of ["20261230100000_ai_credits", "20261230150000_ai_conversations", "20261231100000_ai_chat_files"]) {
    const [up, down] = (await migration(name)).split("-- @up")[1].split("-- @down");
    await db.exec(up);
    await db.exec(up);
    downs.unshift(down);
  }
  // Pretend providers run on http://localhost.
  await db.exec("alter table ai.models drop constraint models_base_url_https");
  await db.query("insert into public.organizations (id, owner, created_by) values ($1, $2, $2)", [ORG, OWNER]);
  await db.query("insert into public.organization_project values ($1, $2)", [PROJECT, ORG]);
  const row = async (sql, values) => (await db.query(sql, values)).rows[0];
  return {
    db, down: downs.join("\n"), row,
    rpc: async (name, args) => {
      const keys = Object.keys(args);
      const values = keys.map((key) => (args[key] && typeof args[key] === "object" ? JSON.stringify(args[key]) : args[key]));
      return (await row(`select public.${name}(${keys.map((key, i) => `${key} => $${i + 1}`).join(", ")}) as out`, values)).out;
    },
    plan: (subscription, org = ORG) => db.query("update public.organizations set metadata = $1 where id = $2", [JSON.stringify({ subscription }), org]),
    credits: async (org = ORG) => (await row("select ai.credit_state($1) as out", [org])).out,
  };
}

// Rebuilds ai.plan_state with a clock the test sets, to look at dates other than today.
export async function planClock(t) {
  const { definition } = await t.row("select pg_get_functiondef('ai.plan_state(uuid)'::regprocedure) as definition");
  await t.db.exec("set timezone = 'UTC'; create function public.test_now() returns timestamptz language sql stable as $$ select current_setting('test.now')::timestamptz $$");
  await t.db.exec(definition.replaceAll("now()", "public.test_now()"));
  return async (time) => {
    await t.db.exec(`set test.now = '${new Date(time).toISOString()}'`);
    return t.row("select * from ai.plan_state($1)", [ORG]);
  };
}

export const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
export const paid = (planKey, days = 20, more = {}) => ({ planKey, status: "active", billingInterval: "month", currentPeriodEnd: inDays(days), ...more });

const sse = (events, named) => events.map((event) => `${named ? `event: ${event.type}\n` : ""}data: ${typeof event === "string" ? event : JSON.stringify(event)}\n\n`);

// The provider's own file store: counts, takes and deletes files. `size` is what each one counts as, or the status it is refused with.
function fileStore() {
  const store = { size: { tokens: 1500 }, counted: [], held: new Map(), deleted: [] };
  const no = (status) => Response.json({ type: "error", error: { type: "x", message: "no" } }, { status });
  store.answer = async (request, path) => {
    if (path === "/v1/messages/count_tokens") {
      store.counted.push(await request.json());
      return store.size.status ? no(store.size.status) : Response.json({ input_tokens: store.size.tokens });
    }
    if (request.method === "DELETE") {
      const id = path.split("/").at(-1);
      store.deleted.push(id);
      return store.held.delete(id) ? Response.json({ id, type: "file_deleted" }) : no(404);
    }
    const file = (await request.formData()).get("file");
    const id = `file_${store.held.size + 1}`;
    store.held.set(id, { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
    return Response.json({ id, type: "file", filename: file.name, mime_type: file.type, size_bytes: file.size, created_at: new Date().toISOString(), downloadable: false, expires_at: null });
  };
  return store;
}

// Plays one scripted answer per request and records what it was sent.
export function provider(script) {
  const requests = [];
  const files = fileStore();
  const server = Deno.serve({ port: 0, onListen: () => {} }, async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/v1/files") || pathname.endsWith("/count_tokens")) return files.answer(request, pathname);
    const turn = script[Math.min(requests.length, script.length - 1)];
    requests.push({ path: new URL(request.url).pathname, key: request.headers.get("x-api-key") ?? request.headers.get("authorization"), body: await request.json() });
    if (turn.status) return new Response(JSON.stringify({ type: "error", error: { type: "x", message: turn.message ?? "no" } }), { status: turn.status, headers: { "content-type": "application/json", "retry-after-ms": "1" } });
    const encoder = new TextEncoder();
    return new Response(new ReadableStream({
      async start(controller) {
        for (const line of turn.lines) {
          try {
            controller.enqueue(encoder.encode(line));
          } catch {
            return;
          }
          if (turn.pause) await new Promise((resolve) => setTimeout(resolve, turn.pause));
        }
        if (turn.cut) controller.error(new Error("cut"));
        else controller.close();
      },
    }), { headers: { "content-type": "text/event-stream" } });
  });
  return { url: `http://localhost:${server.addr.port}`, requests, files, close: () => server.shutdown() };
}

export function claudeTurn({ text = "", tool, usage = { input_tokens: 1000, output_tokens: 1 }, output = 200, stop, pause, cut }) {
  const events = [{ type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content: [], stop_reason: null, stop_sequence: null, usage } }];
  events.push({ type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "", signature: "" } }, { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "sig" } }, { type: "content_block_stop", index: 0 });
  if (text) {
    events.push({ type: "content_block_start", index: 1, content_block: { type: "text", text: "" } });
    for (const part of text.match(/.{1,8}/gs)) events.push({ type: "content_block_delta", index: 1, delta: { type: "text_delta", text: part } });
    events.push({ type: "content_block_stop", index: 1 });
  }
  if (tool) {
    events.push({ type: "content_block_start", index: 2, content_block: { type: "tool_use", id: tool.id, name: tool.name, input: {} } });
    events.push({ type: "content_block_delta", index: 2, delta: { type: "input_json_delta", partial_json: JSON.stringify(tool.input) } }, { type: "content_block_stop", index: 2 });
  }
  events.push({ type: "message_delta", delta: { stop_reason: stop ?? (tool ? "tool_use" : "end_turn"), stop_sequence: null }, usage: { ...usage, output_tokens: output } }, { type: "message_stop" });
  return { lines: sse(cut ? events.slice(0, cut) : events, true), pause, cut };
}

// The answer to a request for a summary: one whole block, with its cost only in `iterations`.
export function summaryTurn({ text = "They run a gala.", stop = "compaction", read = 90000, output = 1000 } = {}) {
  const usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  const events = [{ type: "message_start", message: { id: "msg_2", type: "message", role: "assistant", model: "claude-haiku-5-5", content: [], stop_reason: null, stop_sequence: null, usage } }];
  if (stop === "compaction") events.push({ type: "content_block_start", index: 0, content_block: { type: "compaction", content: text, signature: "signed" } }, { type: "content_block_stop", index: 0 });
  const iterations = [{ type: "compaction", input_tokens: 0, cache_read_input_tokens: read, cache_creation_input_tokens: 0, output_tokens: output }];
  events.push({ type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { ...usage, iterations } }, { type: "message_stop" });
  return { lines: sse(events, true) };
}

export function chatTurn({ reasoning = "", text = "", tool, usage = { prompt_tokens: 1000, prompt_cache_hit_tokens: 400, prompt_cache_miss_tokens: 600, completion_tokens: 200 } }) {
  const chunk = (delta, finish_reason = null) => ({ choices: [{ index: 0, delta, finish_reason }] });
  const chunks = [chunk({ role: "assistant" })];
  if (reasoning) chunks.push(chunk({ reasoning_content: reasoning }));
  if (text) chunks.push(chunk({ content: text }));
  if (tool) {
    const args = JSON.stringify(tool.input);
    chunks.push(chunk({ tool_calls: [{ index: 0, id: tool.id, function: { name: tool.name, arguments: "" } }] }), chunk({ tool_calls: [{ index: 0, function: { arguments: args.slice(0, 5) } }] }), chunk({ tool_calls: [{ index: 0, function: { arguments: args.slice(5) } }] }));
  }
  chunks.push(chunk({}, tool ? "tool_calls" : "stop"), { choices: [], usage }, "[DONE]");
  return { lines: sse(chunks, false) };
}
