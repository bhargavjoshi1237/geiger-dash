// Supabase edge function: the only place in the suite that holds AI provider keys. See README.md beside this file.
import { createGateway } from "./gateway.js";
import { compactAnthropic, readAnthropic, streamAnthropic } from "./providers/anthropic.js";
import { compactOpenAI, readOpenAI, streamOpenAI } from "./providers/openai.js";
import { supabaseApi } from "./supabase_api.js";

const env = { get: (name) => Deno.env.get(name), names: () => Object.keys(Deno.env.toObject()) };

const handle = createGateway({
  env,
  api: supabaseApi(env),
  providers: {
    anthropic: { stream: streamAnthropic, compact: compactAnthropic, read: readAnthropic },
    openai: { stream: streamOpenAI, compact: compactOpenAI, read: readOpenAI },
  },
  // Supabase ends a function after 150 seconds on Free and 400 on Pro, so stop in time to settle.
  stepSeconds: Number(Deno.env.get("AI_STEP_SECONDS")) || 140,
  keepAlive: (promise) => globalThis.EdgeRuntime?.waitUntil(promise),
});

Deno.serve(handle);
