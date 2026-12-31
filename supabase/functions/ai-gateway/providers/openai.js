// Anything that speaks the OpenAI chat format, such as DeepSeek. Turns the stored conversation into that format and back.

export class ProviderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const usageOf = (usage) => {
  const cacheRead = usage?.prompt_cache_hit_tokens ?? usage?.prompt_tokens_details?.cached_tokens ?? 0;
  return { input: Math.max(0, (usage?.prompt_tokens ?? 0) - cacheRead), cacheRead, cacheWrite: 0, output: usage?.completion_tokens ?? 0 };
};

export function toChatMessages(instructions, messages) {
  const chat = [{ role: "system", content: instructions }];
  for (const { role, content } of messages) {
    if (content[0]?.type === "compaction") {
      chat.push({ role: "user", content: `Summary of this chat so far:\n${content[0].content}` });
      continue;
    }
    if (role === "assistant") {
      const text = content.filter((block) => block.type === "text").map((block) => block.text).join("");
      const calls = content.filter((block) => block.type === "tool_use").map((block) => ({
        id: block.id, type: "function", function: { name: block.name, arguments: JSON.stringify(block.input) },
      }));
      // DeepSeek refuses a conversation with tools when an earlier reply's reasoning is missing.
      const reasoning = content.filter((block) => block.type === "reasoning").map((block) => block.text).join("");
      chat.push({ role, content: text || null, ...(calls.length ? { tool_calls: calls } : {}), ...(reasoning ? { reasoning_content: reasoning } : {}) });
      continue;
    }
    for (const block of content) {
      if (block.type === "tool_result") chat.push({ role: "tool", tool_call_id: block.tool_use_id, content: block.is_error ? `Error: ${block.content}` : block.content });
    }
    const text = content.filter((block) => block.type === "text").map((block) => block.text).join("\n");
    const pictures = content.filter((block) => block.type === "file").flatMap((block) => [{ type: "text", text: `${block.name}:` }, { type: "image_url", image_url: { url: block.url } }]);
    if (text) chat.push({ role: "user", content: pictures.length ? [...pictures, { type: "text", text }] : text });
  }
  return chat;
}

async function request({ model, apiKey, body, signal }) {
  const url = `${model.base_url.replace(/\/$/, "")}/chat/completions`;
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: model.model, ...body, ...(model.options?.body ?? {}) }),
      signal,
    });
    if (response.ok) return response;
    const problem = await response.text().catch(() => "");
    const retry = response.status === 429 || response.status >= 500;
    if (!retry || attempt === 2) throw new ProviderError(response.status, problem.slice(0, 300));
    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
  }
}

async function* serverEvents(body) {
  let buffer = "";
  for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const data = line.startsWith("data:") ? line.slice(5).trim() : "";
      if (data && data !== "[DONE]") yield JSON.parse(data);
    }
  }
}

const STOPS = { stop: "end_turn", tool_calls: "tool_use", length: "max_tokens", content_filter: "refusal" };

export async function* streamOpenAI({ model, apiKey, instructions, tools, messages, maxTokens, signal }) {
  const response = await request({
    model, apiKey, signal,
    body: {
      messages: toChatMessages(instructions, messages),
      max_tokens: maxTokens,
      stream: true,
      stream_options: { include_usage: true },
      ...(tools.length ? { tools: tools.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.input_schema } })) } : {}),
    },
  });

  let text = "";
  let reasoning = "";
  let finish = null;
  let usage = usageOf();
  const calls = [];
  for await (const chunk of serverEvents(response.body)) {
    if (chunk.usage) {
      usage = usageOf(chunk.usage);
      yield { type: "usage", usage };
    }
    const choice = chunk.choices?.[0];
    if (!choice) continue;
    finish = choice.finish_reason ?? finish;
    const delta = choice.delta ?? {};
    if (delta.reasoning_content) {
      if (!reasoning) yield { type: "thinking" };
      reasoning += delta.reasoning_content;
      yield { type: "written", length: delta.reasoning_content.length };
    }
    if (delta.content) {
      text += delta.content;
      yield { type: "text", text: delta.content };
    }
    for (const part of delta.tool_calls ?? []) {
      const index = part.index ?? 0;
      if (!calls[index]) {
        // Some providers count their calls from zero in every reply; the app needs an id that no other call in the chat ever had.
        calls[index] = { id: `call_${crypto.randomUUID()}`, name: part.function?.name ?? "", input: "" };
        yield { type: "tool_start", id: calls[index].id, name: calls[index].name };
      }
      calls[index].input += part.function?.arguments ?? "";
      yield { type: "written", length: (part.function?.arguments ?? "").length };
    }
  }
  if (!finish) throw new ProviderError(502, "The reply was cut off.");

  const content = [
    ...(reasoning ? [{ type: "reasoning", text: reasoning }] : []),
    ...(text ? [{ type: "text", text }] : []),
    ...calls.filter(Boolean).map((call) => ({ type: "tool_use", id: call.id, name: call.name, input: parseInput(call.input) })),
  ];
  yield { type: "end", content, stop: calls.length && finish === "stop" ? "tool_use" : STOPS[finish] ?? finish, usage };
}

const SUM_UP = "Sum up this chat so it can go on from your summary alone. Keep every fact and decision about the event, what was changed, what is still open, and what the person asked for last. Write only the summary, without calling a tool.";

export async function compactOpenAI({ model, apiKey, instructions, tools, messages, maxTokens, signal }) {
  let end;
  const asked = [...messages, { role: "user", content: [{ type: "text", text: SUM_UP }] }];
  for await (const event of streamOpenAI({ model, apiKey, instructions, tools, messages: asked, maxTokens, signal })) end = event;
  const text = end.content.filter((block) => block.type === "text").map((block) => block.text).join("").trim();
  return { content: end.stop === "end_turn" && text ? [{ type: "compaction", content: text }] : null, stop: end.stop, usage: end.usage };
}

// These providers take a picture as a link and count it only when it is used, so this is a ceiling.
export const countOpenAI = () => Promise.resolve(6000);

// Broken JSON is kept as it came, so the tool can answer with an error the model understands.
function parseInput(value) {
  try {
    const input = JSON.parse(value || "{}");
    return input && typeof input === "object" && !Array.isArray(input) ? input : { INVALID_JSON: value };
  } catch {
    return { INVALID_JSON: value };
  }
}

export async function readOpenAI({ model, apiKey, instructions, file, maxTokens, signal }) {
  if (file.type === "application/pdf") throw new ProviderError(415, "This model reads pictures, not PDFs.");
  const response = await request({
    model, apiKey, signal,
    body: {
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: [{ type: "image_url", image_url: { url: file.url } }, { type: "text", text: "Write out what this says." }] },
      ],
    },
  });
  const answer = await response.json();
  const choice = answer.choices?.[0];
  return { text: choice?.message?.content ?? "", stop: STOPS[choice?.finish_reason] ?? choice?.finish_reason, usage: usageOf(answer.usage) };
}
