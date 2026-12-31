// Claude, and anything that speaks the same format. Conversations are stored in this format already.
import { Buffer } from "node:buffer";
import Anthropic, { toFile } from "@anthropic-ai/sdk";

const count = (value) => value ?? 0;

const usageOf = (usage) => ({
  input: count(usage?.input_tokens),
  cacheRead: count(usage?.cache_read_input_tokens),
  cacheWrite: count(usage?.cache_creation_input_tokens),
  output: count(usage?.output_tokens),
});

const connect = ({ model, apiKey }) => new Anthropic({ apiKey, baseURL: model.base_url, maxRetries: 2, timeout: 120000 });

// A file goes to Claude by the id it was given, with its name. Never change this: every request sends the whole chat again, and chats with files stop working if they come out differently.
const forClaude = (block) => {
  if (block.type !== "file") return [block];
  const source = { type: "file", file_id: block.ref };
  return block.kind === "pdf" ? [{ type: "document", source, title: block.name }] : [{ type: "text", text: `${block.name}:` }, { type: "image", source }];
};

const SUMMARIES = "compact-2026-09-04";

// Everything a chat's requests share. The order is fixed (tools, instructions, messages), so each request finds the one before it in the cache.
// Two cache marks, both for five minutes: one after the instructions, which every chat shares, and one that moves along with the last message.
function chatRequest({ model, instructions, tools, messages, maxTokens }) {
  const official = model.base_url === "https://api.anthropic.com";
  const { effort, fallbacks } = model.options ?? {};
  const summed = messages[0]?.content?.[0]?.type === "compaction";
  const betas = [...(summed ? [SUMMARIES, "thinking-binding-controls-2026-08-01"] : []), ...(fallbacks ? ["server-side-fallback-2026-07-01"] : [])];
  return {
    model: model.model,
    max_tokens: maxTokens,
    system: [{ type: "text", text: instructions, cache_control: { type: "ephemeral" } }],
    messages: messages.map(({ role, content }) => ({ role, content: content.flatMap(forClaude) })),
    ...(official ? { cache_control: { type: "ephemeral" } } : {}),
    ...(tools.length ? { tools: tools.map((tool) => ({ ...tool, ...(official ? { eager_input_streaming: true } : {}) })) } : {}),
    ...(effort ? { output_config: { effort } } : {}),
    // Reasoning kept from before a summary is dropped if it no longer fits, so the chat never gets stuck on it.
    ...(summed ? { thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } } } : {}),
    // Another Claude model answers if a safety check wrongly declines; Haiku has no such fallback.
    ...(fallbacks ? { fallbacks: "default" } : {}),
    ...(betas.length ? { betas } : {}),
  };
}

export async function* streamAnthropic({ model, apiKey, signal, ...chat }) {
  const client = connect({ model, apiKey });
  const stream = client.beta.messages.stream(chatRequest({ model, ...chat }), { signal });

  let usage = usageOf();
  for await (const event of stream) {
    if (event.type === "message_start") {
      usage = usageOf(event.message.usage);
      yield { type: "usage", usage };
    } else if (event.type === "content_block_start") {
      if (event.content_block.type === "thinking") yield { type: "thinking" };
      if (event.content_block.type === "tool_use") yield { type: "tool_start", id: event.content_block.id, name: event.content_block.name };
    } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield { type: "text", text: event.delta.text };
    } else if (event.type === "content_block_delta" && event.delta.type === "input_json_delta") {
      yield { type: "written", length: event.delta.partial_json.length };
    }
  }
  const message = await stream.finalMessage();
  // Kept exactly as it came: reasoning blocks are only valid in an unedited conversation.
  yield { type: "end", content: message.content, stop: message.stop_reason, usage: usageOf(message.usage) };
}

// The same request as the last one, asking for a summary instead of a reply, so nearly all of it comes from the cache.
export async function compactAnthropic({ model, apiKey, signal, ...chat }) {
  const client = connect({ model, apiKey });
  const { fallbacks: _none, betas = [], ...request } = chatRequest({ model, ...chat });
  const stream = client.beta.messages.stream({
    ...request, compaction: { type: "summarize" }, betas: [...new Set([SUMMARIES, ...betas.filter((beta) => !beta.startsWith("server-side-fallback"))])],
  }, { signal });
  const message = await stream.finalMessage();
  // The cost of a summary is only in `iterations`; the usual counts stay at zero.
  const usage = (message.usage.iterations ?? [message.usage]).map(usageOf).reduce((sum, part) => Object.fromEntries(Object.entries(sum).map(([key, value]) => [key, value + part[key]])));
  return { content: message.stop_reason === "compaction" ? message.content : null, stop: message.stop_reason, usage };
}

// What a file adds to a request. Free, and refused with a 400 for anything a chat couldn't take either. Only a copy inside the request can be counted.
export async function countAnthropic({ model, apiKey, file }) {
  const source = { type: "base64", media_type: file.type, data: Buffer.from(file.bytes).toString("base64") };
  const { input_tokens } = await connect({ model, apiKey }).messages.countTokens({
    model: model.model, messages: [{ role: "user", content: [{ type: file.kind === "pdf" ? "document" : "image", source }] }],
  });
  return input_tokens;
}

// Free too: only what a request reads of a file is charged.
export async function uploadAnthropic({ model, apiKey, file }) {
  const { id } = await connect({ model, apiKey }).files.upload({ file: await toFile(file.bytes, file.name, { type: file.type }) });
  return id;
}

export async function removeAnthropic({ model, apiKey, ref }) {
  await connect({ model, apiKey }).files.delete(ref).catch((error) => {
    if (error?.status !== 404) throw error;
  });
}

// One file in, plain text out. The file travels as a link, so the function never holds it in memory.
export async function readAnthropic({ model, apiKey, instructions, file, maxTokens, signal, onEvent = () => {} }) {
  const client = new Anthropic({ apiKey, baseURL: model.base_url, maxRetries: 2, timeout: 120000 });
  const source = { type: "url", url: file.url };
  const stream = client.beta.messages.stream({
    model: model.model,
    max_tokens: maxTokens,
    system: instructions,
    messages: [{ role: "user", content: [{ type: file.type === "application/pdf" ? "document" : "image", source }, { type: "text", text: "Write out what this says." }] }],
    output_config: { effort: "low" },
  }, { signal });
  stream.on("streamEvent", (event) => {
    if (event.type === "message_start") onEvent({ type: "usage", usage: usageOf(event.message.usage) });
  });
  stream.on("text", (text) => onEvent({ type: "written", length: text.length }));
  const message = await stream.finalMessage();
  return { text: message.content.filter((block) => block.type === "text").map((block) => block.text).join("\n"), stop: message.stop_reason, usage: usageOf(message.usage) };
}
