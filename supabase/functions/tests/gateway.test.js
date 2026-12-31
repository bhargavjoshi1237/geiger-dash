import { assert, assertAlmostEquals, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { createGateway } from "../ai-gateway/gateway.js";
import { refusal } from "../ai-gateway/http.js";
import { compactAnthropic, countAnthropic, readAnthropic, removeAnthropic, streamAnthropic, uploadAnthropic } from "../ai-gateway/providers/anthropic.js";
import { compactOpenAI, countOpenAI, readOpenAI, streamOpenAI } from "../ai-gateway/providers/openai.js";
import { supabaseApi } from "../ai-gateway/supabase_api.js";
import { chatTurn, claudeTurn, database, inDays, ORG, OUTSIDER, OWNER, paid, planClock, PROJECT, provider, summaryTurn } from "./world.js";

const KEYS = { AI_KEY_ANTHROPIC: "key-a", AI_KEY_DEEPSEEK: "key-d", OTHER_SECRET: "never" };
const env = { get: (name) => KEYS[name], names: () => Object.keys(KEYS) };
const TOOLS = [{ name: "read_event", description: "Reads the event.", input_schema: { type: "object", properties: {} } }];

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const PDF = new TextEncoder().encode("%PDF-1.7 and the rest");

const sha = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");

async function setup({ script = [claudeTurn({ text: "Hello there." })], plan = paid("basic"), model = "claude-haiku", stepSeconds, graceSeconds, rpc } = {}) {
  const world = await database();
  await world.plan(plan);
  const fake = provider(script);
  await world.db.query("update ai.models set base_url = $1", [fake.url]);
  const waiting = [];
  const removed = [];
  const signed = [];
  const bucket = new Map();
  const handle = createGateway({
    env, stepSeconds, graceSeconds,
    api: {
      isService: (key) => key === "service",
      userId: async (token) => {
        if (token === "owner") return OWNER;
        if (token === "outsider") return OUTSIDER;
        throw refusal("signed_out");
      },
      rpc: rpc ? (name, args) => rpc(name, args, world.rpc) : world.rpc,
      fileUrl: async (path) => { signed.push(path); return `https://files.test/${path}`; },
      readFile: async (path) => {
        if (!bucket.has(path)) throw new Error("storage 404");
        return bucket.get(path);
      },
      removeFile: async (path) => { removed.push(path); bucket.delete(path); },
    },
    providers: {
      anthropic: { stream: streamAnthropic, compact: compactAnthropic, count: countAnthropic, upload: uploadAnthropic, remove: removeAnthropic, read: readAnthropic },
      openai: { stream: streamOpenAI, compact: compactOpenAI, count: countOpenAI, read: readOpenAI },
    },
    keepAlive: (promise) => waiting.push(promise),
  });
  const open = async (token = "session", more = {}) => world.rpc("ai_open_session", { p: {
    project_id: PROJECT, product: "events", subject_id: "event-1", user_id: OWNER, model_id: model, version: "1", instructions: "Help build the event.", tools: TOOLS,
    token_hash: await sha(token), keys: ["AI_KEY_ANTHROPIC", "AI_KEY_DEEPSEEK"], ...more,
  } });
  const post = (body, { user = "owner", session = "session", signal } = {}) => handle(new Request("http://gateway/", {
    method: "POST", signal, headers: { authorization: `Bearer ${user}`, "x-ai-session": session }, body: JSON.stringify({ request_id: crypto.randomUUID(), ...body }),
  }));
  const step = async (body, options) => {
    const response = await post(body, options);
    if (!response.headers.get("content-type").includes("event-stream")) return { status: response.status, ...(await response.json()) };
    const events = (await response.text()).split("\n\n").filter((line) => line.startsWith("data: ")).map((line) => JSON.parse(line.slice(6)));
    return { status: 200, events, last: events.at(-1), text: events.filter((e) => e.type === "text").map((e) => e.text).join("") };
  };
  // Puts a file where the browser would, then hands it over.
  const attach = async (path, { bytes = PNG, type = "image/png", name = "poster.png" } = {}, options) => {
    bucket.set(path, bytes);
    return (await post({ kind: "attach", file: { path, type, name } }, options)).json();
  };
  const messages = async () => (await world.db.query("select role, content from ai.messages order by position")).rows;
  const steps = async () => (await world.db.query("select * from ai.steps order by created_at")).rows;
  const reserved = async () => Number((await world.row("select coalesce(sum(reserved), 0) as r from ai.steps where status = 'running'")).r);
  return { ...world, fake, handle, open, post, step, attach, bucket, messages, steps, reserved, removed, signed, settled: () => Promise.all(waiting), close: async () => { await fake.close(); await world.db.close(); } };
}

const options = { sanitizeOps: false, sanitizeResources: false };
const test = (name, run) => Deno.test({ name, fn: run, ...options });

test("a Claude step streams, saves the reply untouched and charges twice our cost", async () => {
  const t = await setup();
  assertEquals((await t.open()).credits.left, 250);
  const reply = await t.step({ kind: "message", text: "Hi" });
  assertEquals(reply.text, "Hello there.");
  assertEquals(reply.last.stop, "end_turn");
  // 1000 in at $0.10 and 200 out at $0.50 per million is $0.0002: 0.04 credits.
  assertAlmostEquals(reply.last.charged, 0.04, 1e-6);
  assertAlmostEquals(reply.last.credits.left, 249.96, 1e-6);
  assertEquals(await t.reserved(), 0);
  const [question, answer] = await t.messages();
  assertEquals(question.content, [{ type: "text", text: "Hi" }]);
  assertEquals(answer.content[0], { type: "thinking", thinking: "", signature: "sig" });
  const sent = t.fake.requests[0];
  assertEquals([sent.path, sent.key, sent.body.model, sent.body.system[0].text], ["/v1/messages", "Bearer key-a", "claude-haiku-5-5", "Help build the event."]);
  assertEquals([sent.body.fallbacks, sent.body.messages, sent.body.thinking], [undefined, [{ role: "user", content: [{ type: "text", text: "Hi" }] }], undefined]);
  await t.close();
});

test("tool calls go out and their results come back in order, for Claude", async () => {
  const t = await setup({ script: [claudeTurn({ text: "Looking.", tool: { id: "call_1", name: "read_event", input: { part: "date" } } }), claudeTurn({ text: "It is on 5 May." })] });
  await t.open();
  const first = await t.step({ kind: "message", text: "When is it?" });
  assertEquals(first.last.calls, [{ id: "call_1", name: "read_event", input: { part: "date" } }]);
  const second = await t.step({ kind: "results", results: [{ id: "call_1", content: "5 May" }, { id: "made_up", content: "ignored" }] });
  assertEquals(second.text, "It is on 5 May.");
  const sent = t.fake.requests[1].body.messages;
  assertEquals(sent.map((m) => m.role), ["user", "assistant", "user"]);
  assertEquals(sent[1].content.map((b) => b.type), ["thinking", "text", "tool_use"]);
  assertEquals(sent[2].content.filter((b) => b.type === "tool_result").map((b) => [b.tool_use_id, b.content]), [["call_1", "5 May"]]);
  await t.close();
});

test("tool calls work the same for an OpenAI-compatible model, with its reasoning sent back", async () => {
  const t = await setup({ model: "deepseek-flash", script: [chatTurn({ reasoning: "I should look.", tool: { id: "call_1", name: "read_event", input: { part: "date" } } }), chatTurn({ text: "It is on 5 May." })] });
  await t.open();
  const first = await t.step({ kind: "message", text: "When is it?" });
  assertEquals(first.last.stop, "tool_use");
  const [{ id, ...call }] = first.last.calls;
  assertEquals(call, { name: "read_event", input: { part: "date" } });
  // 600 new at $0.30, 400 cached at $0.006, 200 out at $1.20 per million, doubled.
  assertAlmostEquals(first.last.charged, 0.0845, 1e-4);
  const second = await t.step({ kind: "results", results: [{ id, content: "5 May" }] });
  assertEquals(second.text, "It is on 5 May.");
  const { messages, tools } = t.fake.requests[1].body;
  assertEquals(messages.map((m) => m.role), ["system", "user", "assistant", "tool"]);
  assertEquals(messages[2].reasoning_content, "I should look.");
  assertEquals(messages[3], { role: "tool", tool_call_id: id, content: "5 May" });
  assertEquals(tools[0].function.name, "read_event");
  await t.close();
});

test("every call gets an id of its own, and goes back with its result", async () => {
  const again = { id: "call_0", name: "read_event", input: { part: "date" } };
  const t = await setup({ model: "deepseek-flash", script: [chatTurn({ tool: again }), chatTurn({ tool: again }), chatTurn({ text: "Done." })] });
  await t.open();
  const first = (await t.step({ kind: "message", text: "Go" })).last.calls[0].id;
  const second = (await t.step({ kind: "results", results: [{ id: first, content: "one" }] })).last.calls[0].id;
  assert(first !== "call_0" && second !== "call_0" && second !== first);
  assertEquals((await t.step({ kind: "results", results: [{ id: second, content: "two" }] })).text, "Done.");
  const { messages } = t.fake.requests[2].body;
  assertEquals(messages.filter((m) => m.role === "tool").map((m) => [m.tool_call_id, m.content]), [[first, "one"], [second, "two"]]);
  await t.close();
});

test("a new message closes tool calls that never ran", async () => {
  const t = await setup({ script: [claudeTurn({ tool: { id: "call_1", name: "read_event", input: {} } }), claudeTurn({ text: "Fine." })] });
  await t.open();
  await t.step({ kind: "message", text: "Go" });
  await t.step({ kind: "message", text: "Never mind" });
  assertEquals((await t.messages())[2].content, [{ type: "tool_result", tool_use_id: "call_1", content: "This did not run.", is_error: true }, { type: "text", text: "Never mind" }]);
  await t.close();
});

test("nobody gets in without the right sign-in and session", async () => {
  const t = await setup();
  await t.open();
  assertEquals((await t.step({ kind: "message", text: "Hi" }, { user: "nobody" })).error, "signed_out");
  assertEquals((await t.step({ kind: "message", text: "Hi" }, { user: "outsider" })).error, "session_invalid");
  assertEquals((await t.step({ kind: "message", text: "Hi" }, { session: "guess" })).error, "session_invalid");
  await t.db.exec("update ai.sessions set expires_at = now() - interval '1 second'");
  assertEquals((await t.step({ kind: "message", text: "Hi" })).error, "session_expired");
  assertEquals((await t.rpc("ai_open_session", { p: { project_id: PROJECT, user_id: OUTSIDER, keys: ["AI_KEY_ANTHROPIC"] } })).error, "not_allowed");
  assertEquals(t.fake.requests.length, 0);
  await t.close();
});

test("a person who leaves the organization is refused on the next step", async () => {
  const t = await setup();
  await t.open();
  await t.db.query("update public.organizations set owner = $1, created_by = $1", [OUTSIDER]);
  assertEquals((await t.step({ kind: "message", text: "Hi" })).error, "not_allowed");
  await t.close();
});

test("AI is open to exactly the people the organization counts as members", async () => {
  const t = await setup();
  const [creator, member, listed] = ["a3", "a4", "a5"].map((end) => `00000000-0000-0000-0000-0000000000${end}`);
  await t.db.query("update public.organizations set created_by = $1, metadata = metadata || jsonb_build_object('members', jsonb_build_array($2::text))", [creator, listed]);
  await t.db.query("insert into public.organization_users values ($1, $2, 'Member')", [ORG, member]);
  const answers = async () => {
    const list = [];
    for (const person of [OWNER, creator, member, listed, OUTSIDER, null]) {
      await t.db.exec(`set test.uid = '${person ?? ""}'`);
      const { ours, theirs } = await t.row("select ai.is_member($1, $2) as ours, public.is_org_member($1) as theirs", [ORG, person]);
      assertEquals(ours, theirs, `${person}`);
      list.push(ours);
    }
    return list;
  };
  assertEquals(await answers(), [true, true, true, true, false, false]);
  assert((await t.open("listed", { user_id: listed })).sessionId);
  await t.db.exec("update public.organizations set metadata = '{\"members\": \"everyone\"}'");
  assertEquals(await answers(), [true, true, true, false, false, false]);
  await t.db.exec("update public.organizations set deleted_at = now()");
  assertEquals(await answers(), [false, false, false, false, false, false]);
  await t.close();
});

test("a conversation belongs to its own person for as long as they are a member", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  const owns = (user, session = sessionId) => t.rpc("ai_session_owner", { p_session: session, p_user: user });
  await t.db.query("insert into public.organization_users values ($1, $2, 'Member')", [ORG, OUTSIDER]);
  assertEquals([await owns(OWNER), await owns(OUTSIDER), await owns(null)], [true, false, false]);
  assertEquals([await owns(OWNER, crypto.randomUUID()), await owns(OWNER, null)], [false, false]);
  await t.db.exec("update ai.sessions set expires_at = now() - interval '1 hour'");
  assertEquals([await owns(OWNER), await owns(OUTSIDER)], [true, false]);
  await t.db.query("update public.organizations set owner = $1, created_by = $1", [OUTSIDER]);
  assertEquals(await owns(OWNER), false);
  await t.close();
});

test("no plan, an ended plan and an empty balance call no model", async () => {
  for (const plan of [{}, paid("pro", -1), { ...paid("basic"), status: "canceled" }]) {
    const t = await setup({ plan });
    await t.open();
    assertEquals((await t.step({ kind: "message", text: "Hi" })).error, "no_credits");
    assertEquals(t.fake.requests.length, 0);
    assertEquals((await t.messages()).length, 0);
    await t.close();
  }
  const t = await setup();
  await t.open();
  const { period_end } = await t.row("select period_end from ai.plan_state($1)", [ORG]);
  await t.db.query("insert into ai.balances values ($1, $2, 249.99)", [ORG, period_end]);
  const refused = await t.step({ kind: "message", text: "Hi" });
  assertEquals([refused.status, refused.error], [402, "no_credits"]);
  await t.close();
});

test("two steps racing for the last credits can't both have them", async () => {
  const t = await setup({ script: [claudeTurn({ text: "One moment.", pause: 30 })], model: "claude-opus" });
  await t.open("one", { subject_id: "event-1" });
  await t.open("two", { subject_id: "event-2" });
  const { period_end } = await t.row("select period_end from ai.plan_state($1)", [ORG]);
  await t.db.query("insert into ai.balances values ($1, $2, 215)", [ORG, period_end]);
  const both = await Promise.all([t.step({ kind: "message", text: "Hi" }, { session: "one" }), t.step({ kind: "message", text: "Hi" }, { session: "two" })]);
  assertEquals(both.map((r) => r.error ?? "ok").sort(), ["no_credits", "ok"]);
  assertEquals(await t.reserved(), 0);
  await t.close();
});

test("one session runs one step at a time, and a repeated request is refused", async () => {
  const t = await setup({ script: [claudeTurn({ text: "Slow answer here.", pause: 20 })] });
  await t.open();
  const id = crypto.randomUUID();
  const both = await Promise.all([t.step({ kind: "message", text: "Hi", request_id: id }), t.step({ kind: "message", text: "Hi" })]);
  assertEquals(both.map((r) => r.error ?? "ok").sort(), ["busy", "ok"]);
  assertEquals((await t.step({ kind: "message", text: "Hi", request_id: id })).error ?? "ok", both[0].error ? "ok" : "duplicate");
  await t.close();
});

test("a provider failure is free, and continue picks up without repeating the message", async () => {
  const t = await setup({ script: [{ status: 529 }, { status: 529 }, { status: 529 }, claudeTurn({ text: "Back again." })] });
  await t.open();
  const failed = await t.step({ kind: "message", text: "Hi" });
  assertEquals([failed.last.type, failed.last.code], ["error", "unavailable"]);
  assertEquals((await t.credits()).left, 250);
  assertEquals((await t.step({ kind: "continue" })).text, "Back again.");
  assertEquals((await t.messages()).map((m) => m.role), ["user", "assistant"]);
  assertEquals((await t.step({ kind: "continue" })).error, "nothing_to_continue");
  await t.close();
});

test("a connection the provider drops before any words is free", async () => {
  const t = await setup({ script: [claudeTurn({ text: "This never arrives.", cut: 4, pause: 5 })] });
  await t.open();
  assertEquals((await t.step({ kind: "message", text: "Hi" })).last.code, "unavailable");
  assertEquals([(await t.credits()).left, await t.reserved(), (await t.messages()).length], [250, 0, 1]);
  await t.close();
});

test("a connection the provider drops midway keeps and charges the words that came", async () => {
  const t = await setup({ script: [claudeTurn({ text: "This will be cut off soon.", cut: 7, pause: 5 })] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Hi" });
  assertEquals([reply.last.type, reply.last.stop, reply.last.calls, reply.text], ["done", "stopped", [], "This will be cut"]);
  // 1000 in and 16 characters out.
  assertAlmostEquals(reply.last.charged, 0.0204, 1e-6);
  const [step] = await t.steps();
  assertEquals([step.status, step.error, await t.reserved()], ["stopped", "APIConnectionError", 0]);
  assertEquals((await t.messages())[1].content, [{ type: "text", text: "This will be cut" }]);
  await t.close();
});

test("a wrong key is reported as not set up, and the key never leaves", async () => {
  const t = await setup({ script: [{ status: 401, message: "invalid x-api-key key-a" }] });
  await t.open();
  const failed = await t.step({ kind: "message", text: "Hi" });
  assertEquals(failed.last.code, "not_configured");
  assert(!JSON.stringify(failed).includes("key-a"));
  await t.close();
});

// Closes the page as soon as the stream has said `word`.
async function closeAfter(t, body, word) {
  const reader = (await t.post(body)).body.getReader();
  let seen = "";
  while (!seen.includes(word)) {
    const { value, done } = await reader.read();
    if (done) throw new Error(`the stream ended before ${word}: ${seen}`);
    seen += new TextDecoder().decode(value);
  }
  await reader.cancel();
}

const LONG = "A long answer that goes on for quite a while and then some more.";

test("closing the page stops the model, keeps the words and charges only for them", async () => {
  const t = await setup({ graceSeconds: 0.1, script: [claudeTurn({ text: LONG, pause: 40, output: 5000 })] });
  await t.open();
  await closeAfter(t, { kind: "message", text: "Hi" }, '"text"');
  await t.settled();
  const [row] = await t.steps();
  assertEquals(row.status, "stopped");
  assert(row.output_tokens < 50);
  assert(Number(row.charged) > 0 && Number(row.charged) < 0.03);
  assertEquals(await t.reserved(), 0);
  assertEquals((await t.messages())[1].content[0].type, "text");
  await t.close();
});

test("a reply that finishes just after the page closes is saved and charged in full", async () => {
  const t = await setup({ script: [claudeTurn({ text: LONG, tool: { id: "call_1", name: "read_event", input: {} }, pause: 40, output: 5000 }), claudeTurn({ text: "Fine." })] });
  await t.open();
  await closeAfter(t, { kind: "message", text: "Hi" }, '"text"');
  assertEquals((await t.step({ kind: "message", text: "Next" })).error, "busy");
  await t.settled();
  const [row] = await t.steps();
  assertEquals([row.status, row.output_tokens, Number(row.charged)], ["done", 5000, 0.52]);
  assertEquals((await t.messages())[1].content.slice(1).map((block) => block.text ?? block.name), [LONG, "read_event"]);
  assertEquals((await t.step({ kind: "message", text: "Next" })).text, "Fine.");
  await t.close();
});

test("a reply stopped while the model is thinking is charged for what it was sent", async () => {
  const t = await setup({ graceSeconds: 0.05, script: [claudeTurn({ text: LONG, pause: 60 })] });
  await t.open();
  await closeAfter(t, { kind: "message", text: "Hi" }, '"thinking"');
  await t.settled();
  const [row] = await t.steps();
  assertEquals([row.status, row.input_tokens, row.output_tokens, Number(row.charged)], ["stopped", 1000, 1, 0.0201]);
  assertEquals([(await t.messages()).length, await t.reserved()], [1, 0]);
  await t.close();
});

test("the time limit doesn't wait for a page that has closed", async () => {
  const t = await setup({ stepSeconds: 1, script: [claudeTurn({ text: LONG.repeat(4), pause: 100 })] });
  await t.open();
  const started = Date.now();
  await closeAfter(t, { kind: "message", text: "Hi" }, '"thinking"');
  await t.settled();
  assert(Date.now() - started < 2000);
  assertEquals((await t.steps())[0].status, "stopped");
  await t.close();
});

test("a file nobody waits for is charged for what was read, and still removed", async () => {
  const t = await setup({ graceSeconds: 0.6, script: [claudeTurn({ text: LONG, pause: 150, usage: { input_tokens: 40000, output_tokens: 1 } })] });
  const { sessionId } = await t.open();
  await closeAfter(t, { kind: "read", file: { path: `${sessionId}/poster.pdf`, type: "application/pdf" } }, '"start"');
  await t.settled();
  const [row] = await t.steps();
  assertEquals([row.status, row.input_tokens, t.removed.length, await t.reserved()], ["stopped", 40000, 1, 0]);
  assert(Number(row.charged) >= 0.8);
  await t.close();
});

test("a reply is saved without the characters Postgres refuses, and the page runs what was saved", async () => {
  const input = { "na\u0000me": "Ga\u0000la \u{1F389}", list: [{ note: "a\ud800b" }, 3, null, true] };
  const t = await setup({ script: [claudeTurn({ text: "It's\u0000 on.", tool: { id: "call_1", name: "read_event", input } }), claudeTurn({ text: "Done." })] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Go" });
  const kept = { name: "Gala \u{1F389}", list: [{ note: "ab" }, 3, null, true] };
  assertEquals([reply.last.stop, reply.last.calls], ["tool_use", [{ id: "call_1", name: "read_event", input: kept }]]);
  assert(reply.last.charged > 0);
  assertEquals((await t.messages())[1].content.slice(1), [{ type: "text", text: "It's on." }, { type: "tool_use", id: "call_1", name: "read_event", input: kept }]);
  assertEquals((await t.step({ kind: "results", results: [{ id: "call_1", content: "ok" }] })).text, "Done.");
  await t.close();
});

test("a message and a result are saved without those characters too", async () => {
  const t = await setup({ script: [claudeTurn(LOOKUP), claudeTurn({ text: "Done." })] });
  await t.open();
  assertEquals((await t.step({ kind: "message", text: "A\u0000dd a\ud800 ticket" })).last.stop, "tool_use");
  assertEquals((await t.step({ kind: "results", results: [{ id: "call_1", content: "£\u000025" }] })).text, "Done.");
  const saved = await t.messages();
  assertEquals([saved[0].content[0].text, saved[2].content[0].content], ["Add a ticket", "£25"]);
  await t.close();
});

// Lets ai_finish_step through only when `allow` says so; everything else reaches the database.
const finishing = (allow) => {
  const tries = [];
  const rpc = async (name, args, real) => {
    if (name !== "ai_finish_step") return real(name, args);
    tries.push(args.p);
    const problem = allow(args.p, tries.length);
    if (problem) throw problem;
    return real(name, args);
  };
  return { tries, rpc };
};
const LOOKUP = { tool: { id: "call_1", name: "read_event", input: {} } };

test("saving a reply is tried again when the database is briefly away", async () => {
  const { tries, rpc } = finishing((_, count) => (count < 3 ? new Error("connection reset") : null));
  const t = await setup({ rpc, script: [claudeTurn(LOOKUP)] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Go" });
  assertEquals([reply.last.stop, reply.last.calls.length, tries.length], ["tool_use", 1, 3]);
  assertEquals([(await t.messages()).length, await t.reserved()], [2, 0]);
  await t.close();
});

test("a reply that can't be saved is charged, closes its step and runs nothing", async () => {
  const refused = Object.assign(new Error("unsupported"), { permanent: true });
  const { tries, rpc } = finishing((step) => (step.content ? refused : null));
  const t = await setup({ rpc, script: [claudeTurn({ text: "Changing it.", ...LOOKUP }), claudeTurn({ text: "Back again." })] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Go" });
  assertEquals([reply.last.type, reply.last.stop, reply.last.calls, tries.length], ["done", "stopped", [], 2]);
  assertAlmostEquals(reply.last.charged, 0.04, 1e-6);
  assertAlmostEquals((await t.credits()).left, 249.96, 1e-6);
  assertEquals([(await t.steps())[0].status, await t.reserved(), (await t.messages()).length], ["stopped", 0, 1]);
  assertEquals((await t.step({ kind: "continue" })).text, "Back again.");
  await t.close();
});

test("when nothing can be settled the page gets an error and no calls", async () => {
  const { tries, rpc } = finishing(() => new Error("connection reset"));
  const t = await setup({ rpc, script: [claudeTurn(LOOKUP)] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Go" });
  assertEquals([reply.last.type, reply.last.code, reply.last.calls, tries.length], ["error", "unavailable", undefined, 6]);
  await t.close();
});

test("the time limit settles the step before Supabase would cut it off", async () => {
  const t = await setup({ stepSeconds: 0.3, script: [claudeTurn({ text: "A long answer that goes on for quite a while and then some more.", pause: 100 })] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Hi" });
  assertEquals([reply.last.type, reply.last.stop], ["done", "stopped"]);
  assertEquals(await t.reserved(), 0);
  await t.close();
});

test("a refusal runs no tools", async () => {
  const t = await setup({ script: [claudeTurn({ tool: { id: "call_1", name: "read_event", input: {} }, stop: "refusal" })] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Hi" });
  assertEquals([reply.last.stop, reply.last.calls], ["refusal", []]);
  assertEquals((await t.messages())[1].content, [{ type: "text", text: "I can't help with that request." }]);
  await t.close();
});

test("one message pauses at 25 credits and again after 25 more", async () => {
  const tool = { id: "call_1", name: "read_event", input: {} };
  const t = await setup({ plan: paid("pro"), model: "claude-opus", script: [claudeTurn({ tool, usage: { input_tokens: 25000, output_tokens: 1 }, output: 1500 }), claudeTurn({ text: "Done." })] });
  await t.open();
  const first = await t.step({ kind: "message", text: "Go" });
  assert(first.last.charged >= 25);
  const results = [{ id: "call_1", content: "ok" }];
  const paused = await t.step({ kind: "results", results });
  assertEquals([paused.error, paused.spent >= 25], ["confirm_spend", true]);
  assertEquals((await t.messages()).length, 2);
  assertEquals((await t.step({ kind: "results", results, confirm: true })).text, "Done.");
  await t.close();
});

test("forty steps is the most for one message, and a full conversation says so", async () => {
  const t = await setup({ script: [claudeTurn({ tool: { id: "call_1", name: "read_event", input: {} } })] });
  await t.open();
  await t.step({ kind: "message", text: "Go" });
  await t.db.exec("update ai.sessions set message_steps = 40");
  assertEquals((await t.step({ kind: "results", results: [] })).error, "too_many_steps");
  // Summing up older messages can't help when what is new doesn't fit by itself.
  await t.db.exec("update ai.sessions set message_steps = 1, prompt_tokens = 94900");
  await t.db.query("insert into ai.messages values ((select id from ai.sessions), 3, 'user', $1)", [JSON.stringify([{ type: "text", text: "x".repeat(290000) }])]);
  assertEquals((await t.step({ kind: "message", text: "More" })).error, "conversation_full");
  await t.close();
});

test("a file is read once, paid for, and removed; another session's file is refused", async () => {
  const answer = claudeTurn({ text: "Summer Gala, 5 May" });
  const t = await setup({ script: [answer] });
  const { sessionId } = await t.open();
  // The limits on a long run are for the run, not for a file the person adds next.
  await t.db.exec("update ai.sessions set message_steps = 40, message_credits = 60");
  const reply = await t.step({ kind: "read", file: { path: `${sessionId}/poster.pdf`, type: "application/pdf" } });
  assertEquals([reply.last.type, reply.last.text], ["read", "Summer Gala, 5 May"]);
  assert(reply.last.charged > 0);
  assertEquals(t.fake.requests[0].body.messages[0].content[0], { type: "document", source: { type: "url", url: `https://files.test/${sessionId}/poster.pdf` } });
  assertEquals(t.removed, [`${sessionId}/poster.pdf`]);
  assertEquals((await t.messages()).length, 0);
  assertEquals((await t.step({ kind: "read", file: { path: "someone-else/poster.pdf", type: "application/pdf" } })).last.code, "bad_request");
  assertEquals((await t.step({ kind: "read", file: { path: `${sessionId}/x.exe`, type: "application/x-msdownload" } })).error, "bad_request");
  await t.close();
});

test("a long file is charged what it really cost, and never takes the balance below zero", async () => {
  const t = await setup({ script: [claudeTurn({ text: "Contents", usage: { input_tokens: 190000, output_tokens: 1 }, output: 4000 })] });
  const { sessionId } = await t.open();
  const read = () => t.step({ kind: "read", file: { path: `${sessionId}/big.pdf`, type: "application/pdf" } });
  const first = await read();
  // 190,000 in at $0.10 and 4,000 out at $0.50 per million, five times that past 100,000, doubled.
  assertAlmostEquals(first.last.charged, 21, 1e-6);
  assert(Number((await t.steps())[0].reserved) < 21);
  assertAlmostEquals(first.last.credits.left, 229, 1e-6);
  await t.db.query("select ai.take_credits($1, 224)", [ORG]);
  assertEquals((await read()).last.credits.left, 0);
  assertEquals((await read()).error, "no_credits");
  await t.close();
});

test("a chat is never charged more than it reserved", async () => {
  const t = await setup({ script: [claudeTurn({ text: "Hello.", usage: { input_tokens: 90000, output_tokens: 1 } })] });
  await t.open();
  const reply = await t.step({ kind: "message", text: "Hi" });
  assertEquals(reply.last.charged, Number((await t.steps())[0].reserved));
  await t.close();
});

const pictureOf = (id) => ({ type: "image", source: { type: "file", file_id: id } });
const daysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString();

test("a picture and a PDF go to the chat's own model as they are, the same way every time, and the page never learns their ids", async () => {
  const t = await setup({ model: "claude-sonnet" });
  const { sessionId } = await t.open();
  const [poster, menu] = [`${sessionId}/a.png`, `${sessionId}/b.pdf`];
  assertEquals(await t.attach(poster), { ok: true });
  assertEquals(await t.attach(menu, { bytes: PDF, type: "application/pdf", name: "Menu <1>\n.pdf" }), { ok: true });
  // Handing the same one over again does nothing.
  assertEquals(await t.attach(poster), { ok: true });
  assertEquals([[...t.fake.files.held.values()].map((file) => [file.name, file.type, file.bytes.length]), t.removed], [[["a.png", "image/png", PNG.length], ["b.pdf", "application/pdf", PDF.length]], [poster, menu]]);
  assertEquals(t.fake.files.counted.map(({ model, messages }) => [model, messages[0].content[0].type, messages[0].content[0].source.type]), [["claude-sonnet-5-6", "image", "base64"], ["claude-sonnet-5-6", "document", "base64"]]);
  assertEquals([(await t.steps()).length, t.fake.requests.length], [0, 0]);

  const reply = await t.step({ kind: "message", text: "Use these", files: [poster, menu] });
  assertEquals([reply.text, reply.last.stop], ["Hello there.", "end_turn"]);
  const said = { role: "user", content: [
    { type: "text", text: "poster.png:" }, pictureOf("file_1"), { type: "document", source: { type: "file", file_id: "file_2" }, title: "Menu  1  .pdf" }, { type: "text", text: "Use these" },
  ] };
  assertEquals([t.fake.requests[0].body.model, t.fake.requests[0].body.messages], ["claude-sonnet-5-6", [said]]);
  // Only the words before a file count at three bytes a token; the files count as what the provider said.
  const [row] = await t.steps();
  assert(Number(row.reserved) > 3000 * 2.5 / 1e6 * 200);

  await t.step({ kind: "message", text: "Thanks" });
  assertEquals(t.fake.requests[1].body.messages[0], said);
  const { messages } = await t.open("again", { session_id: sessionId });
  assertEquals(messages[0].content, [{ type: "file", path: poster, name: "poster.png", kind: "image" }, { type: "file", path: menu, name: "Menu  1  .pdf", kind: "pdf" }, { type: "text", text: "Use these" }]);
  await t.close();
});

test("a file is checked before it can get into a chat", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  const path = `${sessionId}/a.png`;
  const refused = async (file, options) => (await t.attach(path, file, options)).error;
  assertEquals(await refused({ bytes: new TextEncoder().encode("just words, no picture") }), "bad_file");
  assertEquals(await refused({ bytes: PDF }), "bad_file");
  assertEquals(await refused({ type: "text/html" }), "bad_request");
  assertEquals(t.fake.files.counted.length, 0);
  t.fake.files.size = { status: 400 };
  assertEquals(await refused(), "bad_file");
  t.fake.files.size = { tokens: 57001 };
  assertEquals(await refused({ bytes: PDF, type: "application/pdf" }), "file_too_long");
  t.fake.files.size = { tokens: 1500 };
  // A picture saved under the wrong ending is sent as what it is.
  assertEquals(await refused({ bytes: JPEG }), undefined);
  assertEquals([t.fake.files.counted.at(-1).messages[0].content[0].source.media_type, t.fake.files.held.get("file_1").type], ["image/jpeg", "image/jpeg"]);
  assertEquals([t.fake.files.held.size, t.bucket.size], [1, 0]);

  // Someone else's file, or one that was never handed over, can't be sent.
  assertEquals((await t.attach("someone-else/a.png")).error, "bad_request");
  assertEquals((await t.attach(`${sessionId}/b.png`, {}, { user: "outsider" })).error, "session_invalid");
  await t.db.query("insert into ai.files (path, user_id, model_id, name, kind, tokens, ref) values ('other/x.png', $1, 'claude-haiku', 'x', 'image', 10, 'file_9')", [OUTSIDER]);
  assertEquals((await t.attach("other/x.png")).error, "bad_request");
  for (const file of ["other/x.png", `${sessionId}/never.png`]) assertEquals((await t.step({ kind: "message", text: "Hi", files: [file] })).error, "file_gone");
  assertEquals((await t.step({ kind: "message", text: "Hi", files: Array(6).fill(path) })).error, "bad_request");
  assertEquals([(await t.messages()).length, await t.reserved()], [0, 0]);
  await t.close();
});

test("only a plain file name in the session's own folder can be handed over", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  for (const path of ["", "/", "/..", "/../x.png", "/%2e%2e/x.png", "/a/b.png", "/.hidden", "/a..png", "/a b.png", "/a.png?x=1", "/a.png\n", "/a\\b.png", "x/a.png"]) {
    assertEquals((await t.attach(`${sessionId}${path}`)).error, "bad_request", JSON.stringify(path));
  }
  assertEquals([t.fake.files.counted.length, t.removed.length], [0, 0]);
  await t.close();
});

test("adding files needs credits and a model that can see them, and can't pile up", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  await t.db.query("insert into ai.files (path, user_id, model_id, name, kind, tokens, ref) select 'w/' || n, $1, 'claude-haiku', 'x', 'image', 10, 'f' || n from generate_series(1, 20) n", [OWNER]);
  assertEquals((await t.attach(`${sessionId}/a.png`)).error, "too_many_files");
  await t.db.exec("delete from ai.files; update ai.models set reads = '{image}'");
  assertEquals((await t.attach(`${sessionId}/a.pdf`, { bytes: PDF, type: "application/pdf" })).error, "cannot_read_files");
  await t.db.query("select ai.take_credits($1, 250)", [ORG]);
  assertEquals((await t.attach(`${sessionId}/a.png`)).error, "no_credits");
  await t.close();
});

test("a provider without a file store gets a link to each picture, made anew for every request", async () => {
  const t = await setup({ model: "deepseek-flash", script: [chatTurn({ text: "A gala." })] });
  const { sessionId } = await t.open();
  const path = `${sessionId}/a.png`;
  assertEquals(await t.attach(path), { ok: true });
  assertEquals([t.removed, t.fake.files.held.size], [[], 0]);
  await t.step({ kind: "message", text: "What is this?", files: [path] });
  assertEquals(t.fake.requests[0].body.messages[1], { role: "user", content: [{ type: "text", text: "poster.png:" }, { type: "image_url", image_url: { url: `https://files.test/${path}` } }, { type: "text", text: "What is this?" }] });
  await t.step({ kind: "message", text: "Thanks" });
  assertEquals(t.signed, [path, path]);
  await t.close();
});

test("files that don't fit are refused, and a chat with many is summed up before the next one", async () => {
  const t = await setup({ script: [claudeTurn({ text: "Ok." }), summaryTurn(), claudeTurn({ text: "Ok." })] });
  const { sessionId } = await t.open();
  const add = async (n) => (await t.attach(`${sessionId}/${n}.png`), `${sessionId}/${n}.png`);
  t.fake.files.size = { tokens: 50000 };
  const long = [await add("x"), await add("y")];
  assertEquals((await t.step({ kind: "message", text: "Hi", files: long })).error, "files_too_long");
  t.fake.files.size = { tokens: 10 };
  const small = [];
  for (let n = 1; n <= 5; n += 1) small.push(await add(n));
  const content = small.map((path) => ({ type: "file", path, name: "x", kind: "image", tokens: 10, ref: "file_1" }));
  for (let n = 0; n < 4; n += 1) {
    await t.db.query("insert into ai.messages (session_id, position, role, content) values ($1, $2, 'user', $3), ($1, $2 + 1, 'assistant', '[{\"type\": \"text\", \"text\": \"Ok.\"}]')", [sessionId, n * 2 + 1, JSON.stringify([...content, { type: "text", text: "Look" }])]);
  }
  // Words alone still go; one more picture needs a summary first.
  assertEquals((await t.step({ kind: "message", text: "Go on" })).events[0].type, "start");
  const reply = await t.step({ kind: "message", text: "And this", files: [small[0]] });
  assertEquals(reply.events.slice(0, 3).map((event) => event.type), ["compacting", "compacted", "start"]);
  const sent = t.fake.requests.at(-1).body.messages.flatMap((message) => message.content);
  assertEquals(sent.filter((block) => block.type === "image").length, 1);
  await t.close();
});

test("a file is deleted once no chat holds it, a day after it came in, and never while a copy still does", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  const paths = [`${sessionId}/a.png`, `${sessionId}/unsent.png`];
  for (const path of paths) await t.attach(path);
  await t.step({ kind: "message", text: "Look", files: [paths[0]] });
  await t.settled();
  assertEquals(t.fake.files.deleted, []);
  const age = () => t.db.query("update ai.files set created_at = $1", [daysAgo(2)]);
  await age();
  const copy = await t.rpc("ai_manage_session", { p: { ...mine, session_id: sessionId, action: "copy" } });
  await t.rpc("ai_manage_session", { p: { ...mine, session_id: sessionId, action: "delete" } });
  await t.open("copy", { session_id: copy.sessionId });
  await t.step({ kind: "message", text: "And now?", files: [paths[0]] }, { session: "copy" });
  await t.settled();
  assertEquals(t.fake.files.deleted, ["file_2"]);
  assertEquals(t.fake.requests.at(-1).body.messages.flatMap((message) => message.content).filter((block) => block.type === "image"), [pictureOf("file_1"), pictureOf("file_1")]);

  await t.rpc("ai_manage_session", { p: { ...mine, session_id: copy.sessionId, action: "delete" } });
  // What was marked for deletion can't be sent any more, even before it is gone.
  await t.db.exec("update ai.files set spent_at = now()");
  await t.open("three");
  assertEquals((await t.step({ kind: "message", text: "Again", files: [paths[0]] }, { session: "three" })).error, "file_gone");
  await t.db.query("update ai.files set spent_at = $1", [daysAgo(1)]);
  await t.step({ kind: "message", text: "Hi" }, { session: "three" });
  await t.settled();
  assertEquals([t.fake.files.deleted, (await t.row("select count(*)::int as n from ai.files")).n], [["file_2", "file_1"], 0]);
  await t.close();
});

test("only a plain file name in the session's own folder is ever signed or removed", async () => {
  const t = await setup({ script: [claudeTurn({ text: "Doors 7pm" })] });
  const { sessionId } = await t.open();
  const refused = ["", "/", "/..", "/../x.pdf", "/%2e%2e/x.pdf", "/%2E%2E/%2e%2e/bucket/x.pdf", "/.\t./x.pdf", "/.\n./x.pdf", "/a/b.pdf", "/.hidden", "/a..pdf", "/a b.pdf", "/a.pdf?x=1", "/a.pdf#x", "/a.pdf\n", "/a\\b.pdf", "x/a.pdf"];
  for (const path of refused) {
    const reply = await t.step({ kind: "read", file: { path: `${sessionId}${path}`, type: "application/pdf" } });
    assertEquals(reply.last.code, "bad_request", JSON.stringify(path));
  }
  assertEquals([t.signed, t.removed, t.fake.requests.length, await t.reserved()], [[], [], 0, 0]);
  const name = "3f0c_Menu-1.v2.pdf";
  assertEquals((await t.step({ kind: "read", file: { path: `${sessionId}/${name}`, type: "application/pdf" } })).last.text, "Doors 7pm");
  assertEquals([t.signed, t.removed], [[`${sessionId}/${name}`], [`${sessionId}/${name}`]]);
  await t.close();
});

test("reopening brings the conversation back without its reasoning", async () => {
  const t = await setup();
  const first = await t.open();
  await t.step({ kind: "message", text: "Hi" });
  const again = await t.open("renewed", { resume: true });
  assertEquals(again.sessionId, first.sessionId);
  assertEquals(again.messages.map((m) => m.content.map((b) => b.type)), [["text"], ["text"]]);
  assertEquals((await t.step({ kind: "message", text: "Hi" })).error, "session_invalid");
  assertEquals((await t.step({ kind: "message", text: "Hi again" }, { session: "renewed" })).text, "Hello there.");
  assertEquals(again.messages.map((m) => m.position), [1, 2]);
  assert((await t.open("other")).sessionId !== first.sessionId);
  await t.close();
});

test("an older chat goes on with the new instructions, and leaves out reasoning from before them", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  await t.step({ kind: "message", text: "Hi" });
  await t.open("later", { session_id: sessionId, version: "2", instructions: "New ones." });
  await t.step({ kind: "message", text: "Go on" }, { session: "later" });
  await t.step({ kind: "message", text: "And on" }, { session: "later" });
  const { system, messages } = t.fake.requests[2].body;
  assertEquals(system[0].text, "New ones.");
  assertEquals(messages.map((m) => m.content.map((b) => b.type)), [["text"], ["text"], ["text"], ["thinking", "text"], ["text"]]);
  await t.close();
});

test("new instructions wait until open tool calls are answered", async () => {
  const t = await setup({ script: [claudeTurn({ tool: { id: "call_1", name: "read_event", input: {} } }), claudeTurn({ text: "Fine." })] });
  const { sessionId } = await t.open();
  await t.step({ kind: "message", text: "Hi" });
  await t.open("later", { session_id: sessionId, version: "2", instructions: "New ones." });
  await t.step({ kind: "results", results: [{ id: "call_1", content: "ok" }] }, { session: "later" });
  assertEquals([t.fake.requests[1].body.system[0].text, t.fake.requests[1].body.messages[1].content[0].type], ["Help build the event.", "thinking"]);
  assertEquals((await t.row("select version from ai.sessions")).version, "1");
  await t.close();
});

// Two answered messages, and a chat that is nearly full.
async function nearlyFull(more = {}) {
  const t = await setup({ script: [claudeTurn({ text: "One." }), claudeTurn({ text: "Two.", usage: { input_tokens: 94000, output_tokens: 1 }, output: 900 }), summaryTurn(), claudeTurn({ text: "Three.", usage: { input_tokens: 3000, output_tokens: 1 }, output: 100 })], ...more });
  const { sessionId } = await t.open();
  await t.step({ kind: "message", text: "First", title: "Summer gala" });
  const full = await t.step({ kind: "message", text: "Second" });
  return { ...t, sessionId, full };
}

test("a chat that is nearly full is summed up by itself, and the message still goes out", async () => {
  const t = await nearlyFull();
  assertEquals(t.full.last.context, { used: 94900, limit: 95000 });
  const reply = await t.step({ kind: "message", text: "Third, which needs more room than is left. ".repeat(20) });
  assertEquals(reply.events.filter((e) => e.type !== "text").map((e) => e.type), ["compacting", "compacted", "start", "thinking", "done"]);
  assertEquals(reply.text, "Three.");

  // The summary is asked for with exactly what the last request sent, so it comes from the cache.
  const [, last, asked, next] = t.fake.requests.map((r) => r.body);
  assertEquals([asked.messages, asked.system, asked.tools, asked.output_config], [last.messages, last.system, last.tools, last.output_config]);
  assertEquals([asked.compaction, last.compaction, next.compaction], [{ type: "summarize" }, undefined, undefined]);
  // Afterwards the summary comes first, untouched, then the reply after it with its reasoning.
  assertEquals(next.messages.map((m) => [m.role, m.content[0].type]), [["assistant", "compaction"], ["assistant", "thinking"], ["user", "text"]]);
  assertEquals(next.messages[0].content[0], { type: "compaction", content: "They run a gala.", signature: "signed" });
  assertEquals(next.thinking.block_binding, { prefix_mismatch_behavior: "drop_block" });

  // 90,000 cached at $0.01 and 1,000 out at $0.50 per million, doubled.
  assertAlmostEquals(reply.events[1].charged, 0.28, 1e-6);
  assert(reply.events[1].context.used < 5000);
  assertEquals(reply.last.context, { used: 3100, limit: 95000 });
  // Everything said is still there for the person.
  const again = await t.open("later", { session_id: t.sessionId });
  assertEquals([again.messages.length, again.summaries, again.title], [6, [3], "Summer gala"]);
  await t.close();
});

test("no request goes over the limit, whatever is added", async () => {
  const t = await nearlyFull();
  await t.step({ kind: "message", text: "x".repeat(20000) });
  const sizes = t.fake.requests.map((r) => JSON.stringify(r.body.messages).length / 3);
  assert(sizes.at(-1) < 10000);
  const { rows } = await t.db.query("select max_prompt_tokens as most from ai.models where provider = 'anthropic'");
  assert(rows.length === 3 && rows.every((row) => row.most <= 95000));
  await t.close();
});

test("Claude is asked to cache after the instructions and after the last message, for five minutes", async () => {
  const bodies = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return new Response(claudeTurn({ text: "Hi." }).lines.join(""), { headers: { "content-type": "text/event-stream" } });
  };
  try {
    const model = { base_url: "https://api.anthropic.com", model: "claude-haiku-5-5", options: { effort: "medium" } };
    const chat = { model, apiKey: "k", instructions: "Help.", tools: TOOLS, messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }], maxTokens: 10 };
    for await (const _ of streamAnthropic(chat));
    await compactAnthropic(chat);
  } finally {
    globalThis.fetch = real;
  }
  const mark = { type: "ephemeral" };
  assertEquals([bodies[0].cache_control, bodies[0].system[0].cache_control, bodies[0].tools[0].cache_control], [mark, mark, undefined]);
  // Nothing before the end of the messages differs between a reply and a summary, or the cache would miss.
  const { compaction, stream: _a, ...summary } = bodies[1];
  const { stream: _b, ...reply } = bodies[0];
  assertEquals([compaction, summary], [{ type: "summarize" }, reply]);
});

test("a summary that fails is free, and the message can go again", async () => {
  const t = await nearlyFull({ script: [claudeTurn({ text: "One." }), claudeTurn({ text: "Two.", usage: { input_tokens: 94000, output_tokens: 1 }, output: 900 }), summaryTurn({ stop: "max_tokens" }), summaryTurn(), claudeTurn({ text: "Three." })] });
  const before = (await t.credits()).left;
  const text = "Third ".repeat(100);
  const failed = await t.step({ kind: "message", text });
  assertEquals([failed.last.type, failed.last.code], ["error", "unavailable"]);
  assertEquals([(await t.credits()).left, (await t.messages()).length, await t.reserved()], [before, 4, 0]);
  assertEquals((await t.step({ kind: "message", text })).text, "Three.");
  await t.close();
});

test("a message isn't sent when the person leaves while the chat is summed up", async () => {
  const t = await nearlyFull();
  await closeAfter(t, { kind: "message", text: "Third ".repeat(100) }, "compacting");
  await t.settled();
  assertEquals([t.fake.requests.length, (await t.messages()).length, await t.reserved()], [3, 4, 0]);
  await t.close();
});

test("a chat without a saved name goes by its first message, without files, notes or quotes", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  const names = async () => [(await t.open("one", { session_id: sessionId })).title, (await t.rpc("ai_list_sessions", { p: mine }))[0].title];
  await t.step({ kind: "message", text: `<quote>\nVIP is $80.\n</quote>\n\nMake it cheaper\n\n<attached name="a.pdf">\n${"Doors 7pm ".repeat(100)}\n</attached>` });
  assertEquals(await names(), ["Make it cheaper", "Make it cheaper"]);
  // A later message never becomes the name.
  await t.step({ kind: "message", text: "Thanks", title: "Thanks" });
  assertEquals(await names(), ["Make it cheaper", "Make it cheaper"]);
  await t.close();
});

test("an empty chat left open for days still works, and other empty ones are cleared away", async () => {
  const t = await setup();
  const { sessionId } = await t.open();
  await t.open("two");
  await t.db.exec("update ai.sessions set updated_at = now() - interval '3 days'");
  assertEquals((await t.open("one", { session_id: sessionId })).sessionId, sessionId);
  assertEquals((await t.row("select count(*)::integer as n from ai.sessions")).n, 1);
  await t.close();
});

test("a person can sum up a chat themselves", async () => {
  const t = await setup({ script: [claudeTurn({ text: "One." }), summaryTurn()] });
  await t.open();
  assertEquals((await t.step({ kind: "compact" })).error, "nothing_to_compact");
  await t.step({ kind: "message", text: "Hi" });
  const reply = await t.step({ kind: "compact" });
  assertEquals(reply.events.map((e) => e.type), ["compacting", "compacted", "done"]);
  assertEquals((await t.step({ kind: "compact" })).error, "nothing_to_compact");
  await t.close();
});

test("an OpenAI-compatible model sums up in words", async () => {
  const t = await setup({ model: "deepseek-flash", script: [chatTurn({ text: "One." }), chatTurn({ text: "A gala in May." }), chatTurn({ text: "Two." })] });
  await t.open();
  await t.step({ kind: "message", text: "Hi" });
  await t.step({ kind: "compact" });
  await t.step({ kind: "message", text: "Go on" });
  assertEquals(t.fake.requests[2].body.messages.map((m) => [m.role, m.content]), [
    ["system", "Help build the event."], ["user", "Summary of this chat so far:\nA gala in May."], ["assistant", "One."], ["user", "Go on"],
  ]);
  await t.close();
});

const mine = { user_id: OWNER, product: "events", subject_id: "event-1", project_id: PROJECT };

test("chats are listed, renamed, pinned, rated, copied and deleted by their own person only", async () => {
  const t = await setup();
  const manage = (session_id, action, more = {}) => t.rpc("ai_manage_session", { p: { ...mine, session_id, action, ...more } });
  const list = () => t.rpc("ai_list_sessions", { p: mine });
  const { sessionId } = await t.open();
  assertEquals(await list(), []);
  await t.step({ kind: "message", text: "Hi", title: "Hi" });
  await t.step({ kind: "message", text: "More", title: "Not used" });
  const second = await t.open("two");
  await t.step({ kind: "message", text: "Another chat" }, { session: "two" });
  assertEquals((await list()).map((c) => [c.title, c.messages, c.model]), [["Another chat", 1, "Claude Haiku 5.5"], ["Hi", 2, "Claude Haiku 5.5"]]);

  await manage(sessionId, "pin", { pinned: true });
  await manage(sessionId, "rename", { title: "  Summer gala  " });
  assertEquals((await manage(sessionId, "rename", { title: " " })).error, "bad_request");
  assertEquals((await list())[0].title, "Summer gala");

  assertEquals(await manage(sessionId, "rate", { position: 2, rating: -1 }), { ok: true });
  assertEquals((await manage(sessionId, "rate", { position: 1, rating: 1 })).error, "not_found");
  assertEquals((await t.open("one", { session_id: sessionId })).messages.map((m) => m.rating), [null, -1, null, null]);
  await manage(sessionId, "rate", { position: 2, rating: 0 });

  // A copy up to an earlier reply goes on from there, and the first chat keeps the rest.
  const copy = await manage(sessionId, "copy", { position: 3, title: "Summer gala (copy)" });
  const opened = await t.open("copy", { session_id: copy.sessionId });
  assertEquals([opened.title, opened.messages.length], ["Summer gala (copy)", 2]);
  await t.step({ kind: "message", text: "Go" }, { session: "copy" });
  assertEquals(t.fake.requests.at(-1).body.messages.length, 3);

  assertEquals(await manage(second.sessionId, "delete"), { ok: true });
  assertEquals((await t.steps()).length, 4);
  assertEquals((await list()).map((c) => c.title).sort(), ["Summer gala", "Summer gala (copy)"]);
  for (const other of [{ user_id: OUTSIDER }, { subject_id: "event-2" }, { product: "forms" }]) {
    assertEquals((await manage(sessionId, "delete", other)).error, "not_found");
    assertEquals((await t.open("x", { session_id: sessionId, ...other })).error, other.user_id ? "not_allowed" : "not_found");
  }
  await t.close();
});

test("a copy never waits for work the first chat did, and a busy chat can't be deleted", async () => {
  const t = await setup({ script: [claudeTurn({ tool: { id: "call_1", name: "read_event", input: {} } })] });
  const { sessionId } = await t.open();
  await t.step({ kind: "message", text: "Go" });
  assertEquals((await t.rpc("ai_manage_session", { p: { ...mine, session_id: sessionId, action: "copy" } })).error, "nothing_to_copy");
  await t.db.exec("update ai.steps set status = 'running'");
  assertEquals((await t.rpc("ai_manage_session", { p: { ...mine, session_id: sessionId, action: "delete" } })).error, "busy");
  await t.close();
});

test("only our own servers learn which keys are set, and never another secret", async () => {
  const t = await setup();
  assertEquals(await (await t.handle(new Request("http://gateway/"))).json(), { ok: true });
  const told = await (await t.handle(new Request("http://gateway/", { headers: { apikey: "service" } }))).json();
  assertEquals(told, { ok: true, keys: ["AI_KEY_ANTHROPIC", "AI_KEY_DEEPSEEK"] });
  assertEquals((await t.handle(new Request("http://gateway/", { method: "OPTIONS" }))).status, 204);
  await assertRejects(() => t.db.query("insert into ai.models (id, label, provider, base_url, model, key_name, input_price, cache_write_price, cache_read_price, output_price) values ('x','x','openai','https://x','x','SUPABASE_SERVICE_ROLE_KEY',1,1,1,1)"));
  await t.close();
});

test("allowances follow the plan, extras, the live price list and trials", async () => {
  const t = await setup();
  const left = async (plan) => { await t.plan(plan); return (await t.credits()).left; };
  assertEquals(await left(paid("plus")), 1000);
  assertEquals(await left(paid("pro", 20, { planSnapshot: { aiAllowance: 2000 }, metrics: { aiCredits: 5000 } })), 5000);
  assertEquals(await left(paid("basic", 20, { planSnapshot: { aiAllowance: 50 }, metrics: { aiCredits: 50 } })), 250);
  assertEquals(await left(paid("basic", 20, { metrics: { aiCredits: 1050 } })), 1250);
  assertEquals(await left({ planKey: "beta", status: "active" }), 25);
  assertEquals(await left({ ...paid("pro"), status: "trialing" }), 25);
  await t.db.query("insert into public.pricing_versions (config) values ($1)", [JSON.stringify({ plans: [{ id: "plus", aiAllowance: 700 }], betaPlan: { aiAllowance: 10 } })]);
  assertEquals(await left(paid("plus")), 700);
  assertEquals(await left(paid("plus", 20, { planSnapshot: { aiAllowance: 1000 }, metrics: { aiCredits: 1500, aiIncluded: 1000 } })), 1500);
  assertEquals(await left({ planKey: "beta", status: "active" }), 10);
  await t.close();
});

test("a yearly plan refills monthly, on the day it ends", async () => {
  const t = await setup({ plan: paid("basic", 200, { billingInterval: "year" }) });
  const { resetsAt } = await t.credits();
  const end = new Date(inDays(200));
  assert(new Date(resetsAt) > new Date() && new Date(resetsAt) < new Date(inDays(32)));
  assert(Math.abs(new Date(resetsAt).getUTCDate() - end.getUTCDate()) <= 3);
  await t.close();
});

test("a monthly plan is one allowance, through February too, and a yearly one is twelve", async () => {
  const t = await setup();
  const at = await planClock(t);
  const allowances = async (billingInterval, bought, days) => {
    const start = Date.parse(bought);
    await t.plan({ planKey: "pro", status: "active", billingInterval, currentPeriodEnd: new Date(start + days * 86400000).toISOString() });
    const periods = new Set();
    for (let hour = 1; hour < days * 24; hour += 6) periods.add((await at(start + hour * 3600000)).period_end.toISOString());
    return periods.size;
  };
  for (const bought of ["2027-01-31T10:00:00Z", "2027-02-01T10:00:00Z", "2027-02-10T10:00:00Z", "2028-02-05T10:00:00Z", "2027-06-10T10:00:00Z"]) assertEquals(await allowances("month", bought, 30), 1, bought);
  for (const bought of ["2027-02-01T10:00:00Z", "2028-01-15T10:00:00Z"]) assertEquals(await allowances("year", bought, 365), 12, bought);
  await t.close();
});

test("Free gets its credits once per owner, across organizations", async () => {
  const t = await setup({ plan: { planKey: "beta", status: "active" } });
  await t.open();
  await t.step({ kind: "message", text: "Hi" });
  assertAlmostEquals((await t.credits()).left, 24.96, 1e-6);
  const second = "00000000-0000-0000-0000-0000000000b2";
  await t.db.query("insert into public.organizations (id, owner, created_by, metadata) values ($1, $2, $2, $3)", [second, OWNER, JSON.stringify({ subscription: { planKey: "beta", status: "active" } })]);
  assertEquals((await t.credits(second)).left, 0);
  await t.close();
});

test("an organization without an owner has no free credits to spend", async () => {
  const t = await database();
  await t.plan({ planKey: "beta", status: "active" });
  assertEquals((await t.credits()).left, 25);
  await t.db.query("update public.organizations set owner = null, created_by = null where id = $1", [ORG]);
  assertEquals((await t.credits()).left, 0);
  await t.db.close();
});

test("a pack is added once per payment, used after the plan, and waits for a plan", async () => {
  const t = await setup();
  for (let i = 0; i < 3; i += 1) assertEquals(await t.rpc("ai_add_topup", { p_org: ORG, p_credits: 1000, p_payment_ref: "cs_1" }), true);
  assertEquals((await t.credits()).left, 1250);
  await t.db.query("select ai.take_credits($1, 300)", [ORG]);
  const after = await t.credits();
  assertEquals([after.used, after.extra, after.left], [250, 950, 950]);
  await t.plan({});
  assertEquals((await t.credits()).left, 0);
  await t.plan(paid("basic", 25));
  assertEquals((await t.credits()).left, 1200);
  await t.close();
});

test("a returned pack gives back what is left of it, once, and leaves other credits alone", async () => {
  const t = await setup();
  const add = (ref) => t.rpc("ai_add_topup", { p_org: ORG, p_credits: 1000, p_payment_ref: ref });
  const giveBack = async (share, ref = "cs_1") => Number(await t.rpc("ai_return_topup", { p_payment_ref: ref, p_share: share }));
  const left = async () => (await t.credits()).left;
  await add("cs_1");
  await add("cs_2");
  // Both can land in the same millisecond, and the older pack is used first.
  await t.db.exec("update ai.grants set created_at = created_at - interval '1 day' where payment_ref = 'cs_1'");
  assertEquals([await giveBack(0.25), await giveBack(0.25), await left()], [250, 250, 2000]);
  assertEquals([await giveBack(1), await giveBack(1), await left()], [1000, 1000, 1250]);
  assertEquals([await giveBack(0), await giveBack(0), await left()], [0, 0, 2250]);
  // The plan's 250 go first, then 900 of the older pack.
  await t.db.query("select ai.take_credits($1, 1150)", [ORG]);
  assertEquals([await giveBack(1), await left()], [100, 1000]);
  assertEquals([await giveBack(0.5), await left()], [100, 1000]);
  assertEquals([await giveBack(0.05), await left()], [50, 1050]);
  assertEquals([await giveBack(0), await left()], [0, 1100]);
  // Reporting the payment again doesn't bring a returned pack back.
  await giveBack(1);
  await add("cs_1");
  assertEquals(await left(), 1000);
  assertEquals(await t.rpc("ai_return_topup", { p_payment_ref: "cs_9", p_share: 1 }), null);
  for (const share of [-0.1, 1.1, null, "NaN"]) await assertRejects(() => t.rpc("ai_return_topup", { p_payment_ref: "cs_1", p_share: share }));
  assertEquals(await left(), 1000);
  await t.close();
});

test("a step nobody finished gives its credits back, and finishing twice charges once", async () => {
  const t = await setup();
  await t.open();
  const begin = async () => t.rpc("ai_begin_step", { p: { token_hash: await sha("session"), user_id: OWNER, request_id: crypto.randomUUID(), kind: "message", text: "Hi", keys: ["AI_KEY_ANTHROPIC"] } });
  const lost = await begin();
  assert((await t.reserved()) > 0);
  assertEquals((await begin()).error, "busy");
  await t.db.exec("update ai.steps set created_at = now() - interval '11 minutes'");
  const next = await begin();
  const done = { step_id: next.stepId, status: "done", content: [{ type: "text", text: "Ok" }], tokens: { input: 1000, output: 100 } };
  const [once, twice] = [await t.rpc("ai_finish_step", { p: done }), await t.rpc("ai_finish_step", { p: done })];
  assertEquals([once.charged, twice.charged, twice.repeated], [once.charged, once.charged, true]);
  await t.rpc("ai_finish_step", { p: { ...done, step_id: lost.stepId } });
  assertEquals([await t.reserved(), (await t.messages()).filter((m) => m.role === "assistant").length], [0, 1]);
  await t.close();
});

test("a step nobody finished stops lowering the balance by itself", async () => {
  const t = await setup();
  await t.open();
  await t.rpc("ai_begin_step", { p: { token_hash: await sha("session"), user_id: OWNER, request_id: crypto.randomUUID(), kind: "message", text: "Hi", keys: ["AI_KEY_ANTHROPIC"] } });
  assertAlmostEquals((await t.credits()).left, 250 - (await t.reserved()), 1e-6);
  assert((await t.reserved()) > 0);
  await t.db.exec("update ai.steps set created_at = now() - interval '9 minutes'");
  assert((await t.credits()).left < 250);
  await t.db.exec("update ai.steps set created_at = now() - interval '10 minutes'");
  assertEquals((await t.credits()).left, 250);
  await t.close();
});

test("browser roles can only read their own balance", async () => {
  const t = await setup();
  const can = async (role, name) => (await t.row(`select has_function_privilege('${role}', '${name}', 'execute') as ok`)).ok;
  for (const name of ["public.ai_open_session(jsonb)", "public.ai_session_owner(uuid,uuid)", "public.ai_begin_step(jsonb)", "public.ai_finish_step(jsonb)", "public.ai_list_sessions(jsonb)", "public.ai_manage_session(jsonb)", "public.ai_attach_file(jsonb)", "public.ai_spent_files(jsonb)", "ai.thread(uuid,integer)", "public.ai_add_topup(uuid,numeric,text,uuid)", "public.ai_return_topup(text,numeric)", "ai.credit_state(uuid)", "ai.take_credits(uuid,numeric)"]) {
    assertEquals([await can("anon", name), await can("authenticated", name)], [false, false], name);
    if (name.startsWith("public.")) assertEquals(await can("service_role", name), true, name);
  }
  assertEquals([await can("anon", "public.ai_credits(uuid)"), await can("authenticated", "public.ai_credits(uuid)")], [false, true]);
  assertEquals((await t.row("select has_schema_privilege('authenticated', 'ai', 'usage') as ok")).ok, false);
  await t.db.exec(`set test.uid = '${OUTSIDER}'`);
  assertEquals((await t.row("select public.ai_credits($1) as out", [ORG])).out, null);
  await t.db.exec(`set test.uid = '${OWNER}'`);
  assertEquals((await t.row("select public.ai_credits($1) as out", [ORG])).out.left, 250);
  await t.close();
});

test("a project without one clear organization is refused, and the migration undoes itself", async () => {
  const t = await setup();
  const other = "00000000-0000-0000-0000-0000000000c2";
  assertEquals((await t.open("x", { project_id: other })).error, "no_organization");
  await t.db.query("insert into public.organizations (id, owner) values ('00000000-0000-0000-0000-0000000000b3', $1)", [OWNER]);
  await t.db.query("insert into public.organization_project values ($1, '00000000-0000-0000-0000-0000000000b3')", [PROJECT]);
  assertEquals((await t.open("y")).error, "many_organizations");
  await t.db.exec(t.down);
  assertEquals((await t.row("select count(*)::int as n from pg_proc where proname like 'ai\\_%'")).n, 0);
  await t.close();
});

test("Supabase is asked with the right key for both key formats, and a missing migration reads as not set up", async () => {
  const calls = [];
  const answer = (body, status = 200) => async (url, init) => { calls.push({ url, ...init }); return new Response(JSON.stringify(body), { status }); };
  const settings = (values) => ({ get: (name) => values[name] });
  const old = settings({ SUPABASE_URL: "https://x.co", SUPABASE_SERVICE_ROLE_KEY: "eyJservice", SUPABASE_ANON_KEY: "eyJanon" });
  const fresh = settings({ SUPABASE_URL: "https://x.co", SUPABASE_SECRET_KEYS: '{"default":"sb_secret_1"}', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_1"}' });

  assertEquals(await supabaseApi(old, answer({ id: OWNER })).userId("token"), OWNER);
  assertEquals([calls[0].url, calls[0].headers.apikey, calls[0].headers.Authorization], ["https://x.co/auth/v1/user", "eyJanon", "Bearer token"]);
  await supabaseApi(old, answer({ ok: 1 })).rpc("ai_begin_step", { p: {} });
  assertEquals([calls[1].headers.apikey, calls[1].headers.Authorization], ["eyJservice", "Bearer eyJservice"]);
  await supabaseApi(fresh, answer({ ok: 1 })).rpc("ai_begin_step", { p: {} });
  assertEquals([calls[2].headers.apikey, calls[2].headers.Authorization], ["sb_secret_1", undefined]);
  assertEquals(await supabaseApi(fresh, answer({ signedURL: "/object/sign/ai-material/a/b.png?token=1" })).fileUrl("a/b.png"), "https://x.co/storage/v1/object/sign/ai-material/a/b.png?token=1");

  calls.length = 0;
  await supabaseApi(fresh, answer({ signedURL: "/x" })).fileUrl("a/%2e%2e/b c?.png");
  assertEquals(calls[0].url, "https://x.co/storage/v1/object/sign/ai-material/a/%252e%252e/b%20c%3F.png");

  const code = (promise) => promise.then(() => "ok", (error) => error.code);
  assertEquals(await code(supabaseApi(old, answer({ code: "PGRST202" }, 404)).rpc("ai_begin_step", {})), "not_configured");
  assertEquals(await code(supabaseApi(old, answer({ code: "57014" }, 500)).rpc("ai_begin_step", {})), "unavailable");
  const again = (status) => supabaseApi(old, answer({}, status)).rpc("ai_finish_step", {}).catch((error) => !error.permanent);
  assertEquals([await again(400), await again(404), await again(429), await again(500), await again(503)], [false, false, true, true, true]);
  assertEquals(await code(supabaseApi(old, answer({}, 403)).userId("token")), "signed_out");
  assertEquals(await code(supabaseApi(old, answer({}, 200)).userId("")), "signed_out");
});

test("a server is known by what its key may do, whichever form of the key it holds", async () => {
  const calls = [];
  const says = (status, body = false) => supabaseApi({ get: (name) => ({ SUPABASE_URL: "https://x.co", SUPABASE_SERVICE_ROLE_KEY: "sb_secret_1" })[name] }, async (url, init) => {
    calls.push({ url, ...init });
    return new Response(JSON.stringify(body), { status });
  });

  // The app holds the older form of the key while Supabase gives the function the newer one.
  assertEquals(await says(200).isService("eyJservice"), true);
  assertEquals([calls[0].url, calls[0].headers.apikey, calls[0].headers.Authorization], ["https://x.co/rest/v1/rpc/ai_session_owner", "eyJservice", "Bearer eyJservice"]);
  assertEquals(await says(200).isService("sb_secret_2"), true);
  assertEquals([calls[1].headers.apikey, calls[1].headers.Authorization], ["sb_secret_2", undefined]);

  assertEquals([await says(401).isService("eyJanon"), await says(403).isService("eyJanon"), await says(404).isService("eyJservice")], [false, false, false]);
  calls.length = 0;
  assertEquals([await says(200).isService(null), await says(200).isService(""), calls.length], [false, false, 0]);

  // Not knowing is an error, so an app never takes it to mean that no key is set.
  assertEquals(await says(500).isService("eyJservice").catch((error) => error.code), "unavailable");
});
