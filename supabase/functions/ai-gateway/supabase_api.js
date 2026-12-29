// What the gateway asks Supabase: who is signed in, the credit functions in 20261230100000_ai_credits.sql, and uploaded files.
import { refusal } from "./http.js";

const TIMEOUT_MS = 15000;
const BUCKET = "ai-material";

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
  const auth = service?.startsWith("eyJ") ? { Authorization: `Bearer ${service}` } : {};

  const storage = async (method, path, body) => {
    const response = await fetcher(`${url}/storage/v1/${path}`, {
      method,
      headers: { apikey: service, ...auth, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`storage ${response.status}`);
    return response.json();
  };

  return {
    isService: (key) => Boolean(service) && sameText(key ?? "", service),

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
      const response = await fetcher(`${url}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { apikey: service, ...auth, "Content-Type": "application/json" },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return response.json();
      const problem = await response.json().catch(() => ({}));
      console.error("[ai-gateway.rpc]", name, response.status, problem.code ?? "", problem.message ?? "");
      // The function exists only once its migration has run.
      const error = refusal(problem.code === "PGRST202" ? "not_configured" : "unavailable");
      // The same request would be refused again.
      error.permanent = response.status < 500 && response.status !== 408 && response.status !== 429;
      throw error;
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

function sameText(a, b) {
  const [left, right] = [new TextEncoder().encode(a), new TextEncoder().encode(b)];
  let different = left.length ^ right.length;
  for (let i = 0; i < right.length; i += 1) different |= (left[i] ?? 0) ^ right[i];
  return different === 0;
}
