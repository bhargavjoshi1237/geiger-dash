// What a plan or a change to one costs today, and when the plan then ends. Shared by /pricing and checkout, so both show and charge the same.
const PERIOD_DAYS = { month: 30, year: 365 };
// Stripe refuses less than this.
const MIN_CENTS = 50;

const toCents = (dollars) => Math.round(dollars * 100);
// Can be used up in a day, so a change pays for at least one month of it.
const usageCost = (estimate) => estimate.aiCost + estimate.emailCost;

// kind: "new" starts a period today, "extend" adds to the current one and keeps its end date, "none" has nothing to pay for.
export function quoteCheckout(pricing, { entitlements, planId, selectedProducts, metrics, isYearly = false }) {
  const { computeEstimate, yearlyMultiplier } = pricing;
  const estimate = computeEstimate({ planId, selectedProducts, metrics });
  const current = entitlements?.hasPaidPlan ? entitlements : null;
  // A yearly plan stays yearly: a monthly change would end the paid year early.
  const interval = isYearly || current?.billingInterval === "year" ? "year" : "month";
  const months = interval === "year" ? yearlyMultiplier : 1;
  const quote = { kind: "new", interval, estimate, creditCents: 0, daysLeft: 0, periodEnd: null, usageInFull: false };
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
  const usage = Math.min(added, Math.max(0, usageCost(estimate) - usageCost(owned)));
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
