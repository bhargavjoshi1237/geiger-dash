// Claude, and anything that speaks the same format. Conversations are stored in this format already.
import Anthropic from "@anthropic-ai/sdk";

const count = (value) => value ?? 0;

const usageOf = (usage) => ({
  input: count(usage?.input_tokens),
  cacheRead: count(usage?.cache_read_input_tokens),
  cacheWrite: count(usage?.cache_creation_input_tokens),
  output: count(usage?.output_tokens),
});

export async function* streamAnthropic({ model, apiKey, instructions, tools, messages, maxTokens, signal }) {
  const client = new Anthropic({ apiKey, baseURL: model.base_url, maxRetries: 2, timeout: 120000 });
  const official = model.base_url === "https://api.anthropic.com";
  const options = model.options ?? {};
  const stream = client.beta.messages.stream({
    model: model.model,
    max_tokens: maxTokens,
    system: [{ type: "text", text: instructions, cache_control: { type: "ephemeral" } }],
    messages,
    ...(official ? { cache_control: { type: "ephemeral" } } : {}),
    ...(tools.length ? { tools: tools.map((tool) => ({ ...tool, ...(official ? { eager_input_streaming: true } : {}) })) } : {}),
    ...(options.effort ? { output_config: { effort: options.effort } } : {}),
    // Another Claude model answers if a safety check wrongly declines; Haiku has no such fallback.
    ...(options.fallbacks ? { fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] } : {}),
  }, { signal });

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
