// Turns an organization's recorded subscription (organizations.metadata.
// subscription, written by lib/billing/store.js on a completed purchase) into
// the concrete entitlements the UI and server actions enforce: which products
// are unlocked and how many projects/seats are allowed.
//
import { DEFAULT_PRICING, INCLUDED_PRODUCT_IDS, getPlan, getPlanRank, products as PRODUCT_CATALOG } from "../pricing/plans.js";

const ALL_PRODUCT_IDS = PRODUCT_CATALOG.map((p) => p.id);
const DEFAULT_UNRESTRICTED = false;
const DAY_MS = 24 * 60 * 60 * 1000;
// What the plans included before purchases recorded their own limits; ai.plan_state in the database uses the same amounts.
const FIRST_AI_ALLOWANCES = { basic: 50, plus: 200, pro: 300 };

// Subscriptions recorded before currentPeriodEnd existed run one billing interval from when they were applied (store.js periodEndFor).
function subscriptionEnd(sub) {
  // The beta plan runs until the beta ends, not per billing interval.
  if (sub.planKey === "beta") return null;
  if (sub.currentPeriodEnd) return new Date(sub.currentPeriodEnd).getTime();
  if (!sub.updatedAt) return null;
  return new Date(sub.updatedAt).getTime() + (sub.billingInterval === "year" ? 365 : 30) * DAY_MS;
}

function readSubscription(organization) {
  const meta =
    organization?.metadata && typeof organization.metadata === "object" ? organization.metadata : {};
  const sub = meta.subscription && typeof meta.subscription === "object" ? meta.subscription : null;
  if (!sub) return null;
  // A trial grants the same live access as an active plan for its window.
  if (sub.status !== "active" && sub.status !== "trialing") return null;
  // Once the current period has elapsed the subscription ends — grace/expired
  // orgs get no entitlements until they renew.
  const end = subscriptionEnd(sub);
  if (end && Date.now() >= end) return null;
  return sub;
}

// A purchase can buy more than the plan includes, and the allowance is always the minimum.
function purchasedLimit(allowance, purchased) {
  const included = allowance ?? Infinity;
  const bought = Number(purchased);
  return Number.isFinite(bought) ? Math.max(included, bought) : included;
}

export function getOrgEntitlements(organization) {
  const sub = readSubscription(organization);

  if (!sub) {
    return {
      hasSubscription: false,
      isTrial: false,
      isBeta: false,
      hasPaidPlan: false,
      unrestricted: DEFAULT_UNRESTRICTED,
      planKey: null,
      planName: null,
      planRank: 0,
      billingInterval: null,
      // null = no restriction (every product unlocked).
      unlockedProducts: DEFAULT_UNRESTRICTED ? null : [],
      currentMetrics: null,
      soldCredits: 0,
      extraCredits: 0,
      amountTotal: 0,
      monthlyTotal: 0,
      periodEnd: null,
      daysLeft: null,
      limits: {
        projects: DEFAULT_UNRESTRICTED ? Infinity : 0,
        seats: DEFAULT_UNRESTRICTED ? Infinity : 0,
      },
    };
  }

  // Limits are the ones sold with this purchase, so later pricing edits never reach it; older purchases stay on the code defaults.
  const plan = { ...getPlan(sub.planKey), ...(sub.planSnapshot && typeof sub.planSnapshot === "object" ? sub.planSnapshot : {}) };
  const bought = Array.isArray(sub.products) ? sub.products.filter((id) => ALL_PRODUCT_IDS.includes(id)) : [];
  // , including ones saved before it was.
  const unlockedProducts = Array.from(new Set([...bought, ...INCLUDED_PRODUCT_IDS]));
  const storedMetrics = sub.metrics && typeof sub.metrics === "object" ? sub.metrics : {};
  const soldCredits = sub.planSnapshot?.aiAllowance ?? FIRST_AI_ALLOWANCES[plan.id] ?? plan.aiAllowance;
  const isTrial = sub.status === "trialing";
  const isBeta = plan.id === "beta";
  const end = subscriptionEnd(sub);

  return {
    hasSubscription: true,
    isTrial,
    isBeta,
    // Only a purchase is a floor: checkout and the calculator treat a trial or the free plan like no plan.
    hasPaidPlan: !isTrial && !isBeta,
    unrestricted: false,
    planKey: plan.id,
    planName: plan.name,
    planRank: getPlanRank(plan.id),
    billingInterval: sub.billingInterval || "month",
    unlockedProducts,
    // Previously purchased scale — used as floors so the calculator can't be
    // dragged below what the org already paid for.
    currentMetrics: {
      projects: storedMetrics.projects ?? plan.projectAllowance,
      seats: storedMetrics.seats ?? plan.seatAllowance,
      storage: storedMetrics.storage ?? plan.storageAllowance,
      bandwidth: storedMetrics.bandwidth ?? plan.storageAllowance * 5,
      edgeData: storedMetrics.edgeData ?? 0,
      aiCredits: storedMetrics.aiCredits ?? plan.aiAllowance,
      emails: storedMetrics.emails ?? plan.emailAllowance ?? 0,
    },
    // AI credits a month the plan was sold with. The org keeps them if the plan's published amount is lowered later.
    soldCredits,
    // AI credits a month bought inside the plan, on top of what it was sold with. Packs aren't part of the plan and don't count here.
    extraCredits: Math.max(0, (Number(storedMetrics.aiCredits) || 0) - soldCredits),
    amountTotal: sub.amountTotal ?? 0,
    // What the org pays per month, using the yearly deal it actually bought, so an upgrade's delta survives a change to that deal.
    monthlyTotal:
      (sub.amountTotal ?? 0) / 100 / (sub.billingInterval === "year" ? (sub.yearlyMultiplier ?? DEFAULT_PRICING.yearlyMultiplier) : 1),
    periodEnd: end ? new Date(end).toISOString() : null,
    // Whole days, so a price shown on /pricing doesn't change by the minute.
    daysLeft: end ? Math.floor((end - Date.now()) / DAY_MS) : null,
    limits: {
      projects: purchasedLimit(plan.projectAllowance, storedMetrics.projects),
      seats: purchasedLimit(plan.seatAllowance, storedMetrics.seats),
    },
  };
}

// null unlockedProducts => everything unlocked (grandfathered/unrestricted).
export function isProductUnlocked(entitlements, productId) {
  if (!entitlements || entitlements.unlockedProducts == null) return true;
  return entitlements.unlockedProducts.includes(productId);
}

// A trial that hasn't picked its apps yet; the ones every plan includes don't count.
export function needsTrialApps(entitlements) {
  return Boolean(entitlements?.isTrial) && entitlements.unlockedProducts.every((id) => INCLUDED_PRODUCT_IDS.includes(id));
}

export function canAddProject(entitlements, currentCount) {
  const limit = entitlements?.limits?.projects ?? Infinity;
  if (limit === Infinity) return true;
  return currentCount < limit;
}
