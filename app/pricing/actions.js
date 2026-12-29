"use server";

import { createClient } from "@/utils/supabase/server";
import { getUser } from "@/supabase/user/getUser";
import { isStripeConfigured } from "@/lib/stripe/server";
import { cleanMetrics, products as PRODUCT_CATALOG } from "@/lib/pricing/plans";
import { getLivePricing } from "@/lib/pricing/queries";
import { getBuyerOrganization, openCheckout } from "@/lib/billing/checkout";
import { getOrgEntitlements } from "@/lib/billing/entitlements";
import { quoteCheckout } from "@/lib/billing/quote";

const PRODUCT_NAMES = new Map(PRODUCT_CATALOG.map((p) => [p.id, p.name]));

// Creates a one-time Checkout Session for the configured plan. The total is
// recomputed here from the same pricing module the UI uses — the client-sent
// amount is never trusted. Returns { url } on success, or { error } the client
// maps to a redirect / toast.
export async function createCheckoutAction(payload = {}) {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return { error: "auth" };

  if (!isStripeConfigured()) return { error: "stripe_unconfigured" };

  const { planId, selectedProducts = [], isYearly = false, organizationId = null, pricingVersionId = null } = payload;

  const metrics = cleanMetrics(payload.metrics);

  // Never guess a price: an unreadable version refuses the checkout, and a buyer looking at an older version refreshes instead of being charged a total they didn't see.
  const pricing = await getLivePricing();
  if (!pricing) return { error: "session_failed" };
  if (pricingVersionId !== pricing.versionId) return { error: "price_changed" };
  const { getPlanRank } = pricing;

  // metadata comes with it, so what the org already owns is derived here and the client's view of it is never trusted.
  const org = await getBuyerOrganization(supabase, organizationId);
  if (!org) return { error: "invalid_org" };

  const entitlements = getOrgEntitlements(org);
  // The free plan and a trial are no floor: buying from either is a fresh purchase.
  const { hasPaidPlan } = entitlements;

  // Coming-soon and retired catalog items aren't on sale, so they're dropped unless this org already bought them.
  const owned = new Set(hasPaidPlan ? entitlements.unlockedProducts : []);
  const NOT_ON_SALE = new Set(pricing.products.filter((p) => p.comingSoon || p.retired).map((p) => p.id));
  const purchasableProducts = (Array.isArray(selectedProducts) ? selectedProducts : []).filter(
    (id) => !NOT_ON_SALE.has(id) || owned.has(id),
  );

  // No downgrades: the plan tier, every previously-owned product, and every
  // previously-purchased metric floor must all be present in this submission.
  if (hasPaidPlan) {
    if (getPlanRank(planId) < entitlements.planRank) return { error: "downgrade_blocked" };
    const missingOwnedProduct = entitlements.unlockedProducts.some((id) => !purchasableProducts.includes(id));
    if (missingOwnedProduct) return { error: "downgrade_blocked" };
    // AI credits aren't chosen here: the quote below works them out.
    const belowMetricFloor = Object.entries(entitlements.currentMetrics || {}).some(
      ([key, ownedValue]) => key !== "aiCredits" && !(Number(metrics[key]) >= Number(ownedValue)),
    );
    if (belowMetricFloor) return { error: "downgrade_blocked" };
  }

  const quote = quoteCheckout(pricing, { entitlements, planId, selectedProducts: purchasableProducts, metrics, isYearly });
  // A page opened before credits left the plan can still ask for a different amount; it's refreshed rather than charged a total it didn't show.
  if (metrics.aiCredits !== undefined && metrics.aiCredits !== quote.metrics.aiCredits) return { error: "price_changed" };
  if (quote.kind === "none") return { error: "no_change" };
  const { interval, dueCents: amountCents, periodEnd } = quote;
  const { selectedPlan } = quote.estimate;
  if (!Number.isFinite(amountCents)) return { error: "session_failed" };

  const productIds = purchasableProducts.filter((id) => PRODUCT_NAMES.has(id));
  const productList = productIds.map((id) => PRODUCT_NAMES.get(id));
  const descriptionPrefix = hasPaidPlan ? "Upgrade — " : "";
  const description = productList.length
    ? `${descriptionPrefix}${selectedPlan.name} foundation · ${productList.join(", ")}`
    : `${descriptionPrefix}${selectedPlan.name} foundation`;

  // The metadata ties the payment to the plan on the webhook and the success page.
  return openCheckout({
    user,
    amountCents,
    name: `Geiger ${selectedPlan.name} (${interval}ly estimate)`,
    description,
    metadata: {
      planId: selectedPlan.id,
      billing: interval,
      products: productList.join(","),
      estimateUsd: String(amountCents / 100),
      isUpgrade: String(hasPaidPlan),
    },
    successPath: "/pricing/success?session_id={CHECKOUT_SESSION_ID}",
    cancelPath: "/pricing?checkout=canceled",
    order: {
      organizationId,
      planKey: selectedPlan.id,
      billingInterval: interval,
      products: productIds,
      metrics: quote.metrics,
      pricingVersionId: pricing.versionId,
      periodEnd,
    },
  });
}
