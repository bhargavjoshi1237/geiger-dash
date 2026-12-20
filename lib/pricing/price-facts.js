// Public price facts for marketing copy and JSON-LD, read from the live pricing version so a price change only needs a reindex.
import { getPricing } from "./queries.js";

const PRICED = (plan) => Number.isFinite(plan.price) && plan.price > 0;

// { fromMonthly, toMonthly, plans, trialDays, yearlyMonths, freePlan, versionId } from the published pricing (code defaults if none).
export async function getPriceFacts() {
  const pricing = await getPricing();
  const paid = pricing.plans.filter(PRICED).map((plan) => ({ id: plan.id, name: plan.name, price: plan.price }));
  const prices = paid.map((plan) => plan.price);
  return {
    fromMonthly: prices.length ? Math.min(...prices) : null,
    toMonthly: prices.length ? Math.max(...prices) : null,
    plans: paid,
    trialDays: pricing.trialDays ?? null,
    yearlyMonths: pricing.yearlyMultiplier ?? 12,
    freePlan: pricing.page?.showBeta === false ? null : { name: pricing.betaPlan.name, price: 0 },
    versionId: pricing.versionId,
  };
}

// "Basic $29, Plus $79 and Pro $119 a month", for sentences that list every paid plan.
export function listPlans(facts) {
  const parts = facts.plans.map((plan) => `${plan.name} $${plan.price}`);
  if (parts.length < 2) return parts.length ? `${parts[0]} a month` : "";
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)} a month`;
}
