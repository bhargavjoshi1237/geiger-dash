// What a plan or a change to one costs today, and when the plan then ends. Shared by /pricing and checkout, so both show and charge the same.
const PERIOD_DAYS = { month: 30, year: 365 };
// Stripe refuses less than this.
const MIN_CENTS = 50;

const toCents = (dollars) => Math.round(dollars * 100);

// AI credits a month: what the plan offers, or what the org already has when that's more, counted as ai.plan_state does. Extra credits were once sold inside plans, so those stay with the org; nobody can add any here.
// `added` is how many more a month the org gets than it has now; `aiIncluded` is saved only when the org keeps a larger amount than the plan offers now, so that amount is never billed as an extra.
function monthlyCredits({ getPlan }, planId, current) {
  const offered = getPlan(planId).aiAllowance;
  if (!current) return { added: offered, credits: { aiCredits: offered } };
  const kept = Math.max(getPlan(current.planKey).aiAllowance, current.soldCredits);
  const owned = kept + current.extraCredits;
  const aiCredits = Math.max(offered, owned);
  return { added: aiCredits - owned, credits: { aiCredits, ...(kept > offered ? { aiIncluded: kept } : {}) } };
}

// kind: "new" starts a period today, "extend" adds to the current one and keeps its end date, "none" has nothing to pay for.
// `metrics` comes back with the AI credits filled in, and is what the order saves.
export function quoteCheckout(pricing, { entitlements, planId, selectedProducts, metrics: chosen, isYearly = false }) {
  const { computeEstimate, usageRates, yearlyMultiplier } = pricing;
  const current = entitlements?.hasPaidPlan ? entitlements : null;
  const { added: addedCredits, credits } = monthlyCredits(pricing, planId, current);
  const metrics = { ...chosen, ...credits };
  const estimate = computeEstimate({ planId, selectedProducts, metrics });
  // A yearly plan stays yearly: a monthly change would end the paid year early.
  const interval = isYearly || current?.billingInterval === "year" ? "year" : "month";
  const months = interval === "year" ? yearlyMultiplier : 1;
  const quote = { kind: "new", interval, metrics, estimate, creditCents: 0, daysLeft: 0, periodEnd: null, usageInFull: false };
  const startPeriod = (credit = 0) => ({
    ...quote,
    creditCents: toCents(credit),
    dueCents: Math.max(MIN_CENTS, toCents(estimate.total * months - credit)),
  });

  if (!current) return startPeriod();

  const { daysLeft, monthlyTotal, billingInterval } = current;
  const share = Math.min(1, (daysLeft ?? 0) / PERIOD_DAYS[billingInterval]);
  if (interval !== billingInterval) return startPeriod(monthlyTotal * share);

  const added = estimate.total - monthlyTotal;
  if (toCents(added) <= 0) return { ...quote, kind: "none", dueCents: 0 };
  // Plans saved before end dates existed pay the difference and get a full period, as they always have.
  if (daysLeft === null) return startPeriod(monthlyTotal * months);
  // The checkout link stays open for a day, so a plan ending sooner is bought again.
  if (daysLeft < 1) return startPeriod();

  const owned = computeEstimate({ planId, selectedProducts, metrics: current.currentMetrics });
  // Emails and AI credits can be used up in a day, so a change pays for at least one month of the ones it adds.
  const usage = Math.min(added, Math.max(0, estimate.emailCost - owned.emailCost) + (addedCredits / 1000) * usageRates.aiPer1000);
  const monthsLeft = share * months;
  return {
    ...quote,
    kind: "extend",
    dueCents: Math.max(MIN_CENTS, toCents((added - usage) * monthsLeft + usage * Math.max(1, monthsLeft))),
    daysLeft,
    periodEnd: current.periodEnd,
    usageInFull: usage > 0 && monthsLeft < 1,
  };
}
