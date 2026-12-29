// AI credit packs: the sizes on sale and what each costs today. Shared by the credits page and checkout, so both show and charge the same.
export const PACK_SIZES = [1000, 2500, 5000, 10000];

// What a pack's order is saved under in purchases.plan_key, so it is never read as a plan.
export const CREDIT_PACK_KEY = "ai_credits";

// Stripe refuses less than this.
const MIN_CENTS = 50;

export function listCreditPacks(usageRates) {
  return PACK_SIZES.map((credits) => ({ credits, cents: Math.round((credits / 1000) * usageRates.aiPer1000 * 100) })).filter(
    (pack) => pack.cents >= MIN_CENTS,
  );
}

// The page packs are bought from. `paid` is where Stripe sends a buyer back, and it fills in the session id itself.
export function creditsPath(organizationId, { returnTo = null, paid = false } = {}) {
  const query = [paid && "session_id={CHECKOUT_SESSION_ID}", returnTo && `return=${encodeURIComponent(returnTo)}`].filter(Boolean);
  return `/org/${organizationId}/credits${query.length ? `?${query.join("&")}` : ""}`;
}

// The app page to go back to once a pack is in, marked so the app can say so.
export function boughtReturnPath(path) {
  const url = new URL(path, "https://return.invalid");
  url.searchParams.set("credits", "added");
  return `${url.pathname}${url.search}${url.hash}`;
}
