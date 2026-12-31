// What the gateway asks Supabase: who is signed in, the credit functions in 20261230100000_ai_credits.sql, and uploaded files.
import { refusal } from "./http.js";

const TIMEOUT_MS = 15000;
const BUCKET = "ai-material";
const NO_ID = "00000000-0000-0000-0000-000000000000";

function named(value) {
  try {
    return JSON.parse(value ?? "{}").default;
  } catch {
    return undefined;
  }
}

export function supabaseApi(env, fetcher = fetch) {
  const url = env.get("SUPABASE_URL");
  const service = env.get("SUPABASE_SERVICE_ROLE_KEY") ?? named(env.get("SUPABASE_SECRET_KEYS"));
  const publishable = env.get("SUPABASE_ANON_KEY") ?? named(env.get("SUPABASE_PUBLISHABLE_KEYS"));
  // New-style keys aren't tokens, so only the older kind is also sent as one.
  const keyHeaders = (key) => ({ apikey: key, ...(key?.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "application/json" });

  const callRpc = (name, args, key) =>
    fetcher(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers: keyHeaders(key), body: JSON.stringify(args), signal: AbortSignal.timeout(TIMEOUT_MS) });

  const storage = async (method, path, body) => {
    const response = await fetcher(`${url}/storage/v1/${path}`, {
      method,
      headers: keyHeaders(service),
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`storage ${response.status}`);
    return response.json();
  };

  return {
    // A project's server key comes in more than one form, so this asks for something only a server may call instead of comparing text.
    async isService(key) {
      if (!key) return false;
      const response = await callRpc("ai_session_owner", { p_session: NO_ID, p_user: NO_ID }, key);
      if (response.status >= 500 || response.status === 429) throw refusal("unavailable");
      return response.ok;
    },

    // Asks the sign-in server rather than reading the token, so a signed-out or deleted account stops at once.
    async userId(token) {
      if (!token) throw refusal("signed_out");
      const response = await fetcher(`${url}/auth/v1/user`, {
        headers: { apikey: publishable ?? service, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 401 || response.status === 403) throw refusal("signed_out");
      if (!response.ok) throw refusal("unavailable");
      const user = await response.json();
      if (!user?.id) throw refusal("signed_out");
      return user.id;
    },

    async rpc(name, args) {
      const response = await callRpc(name, args, service);
      if (response.ok) return response.json();
      const problem = await response.json().catch(() => ({}));
      console.error("[ai-gateway.rpc]", name, response.status, problem.code ?? "", problem.message ?? "");
      // The function exists only once its migration has run.
      const error = refusal(problem.code === "PGRST202" ? "not_configured" : "unavailable");
      // The same request would be refused again.
      error.permanent = response.status < 500 && response.status !== 408 && response.status !== 429;
      throw error;
    },

    async readFile(path) {
      const encoded = path.split("/").map(encodeURIComponent).join("/");
      const response = await fetcher(`${url}/storage/v1/object/${BUCKET}/${encoded}`, { headers: keyHeaders(service), signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`storage ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    },

    // A link the model's own servers can open for ten minutes.
    async fileUrl(path) {
      const encoded = path.split("/").map(encodeURIComponent).join("/");
      const { signedURL } = await storage("POST", `object/sign/${BUCKET}/${encoded}`, { expiresIn: 600 });
      return `${url}/storage/v1${signedURL}`;
    },

    removeFile: (path) => storage("DELETE", `object/${BUCKET}`, { prefixes: [path] }),
  };
}
