"use server";

import { createClient } from "@/utils/supabase/server";
import { getUser } from "@/supabase/user/getUser";
import { isStripeConfigured } from "@/lib/stripe/server";
import { getLivePricing } from "@/lib/pricing/queries";
import { getAiCredits } from "@/lib/billing/credits";
import { getBuyerOrganization, openCheckout } from "@/lib/billing/checkout";
import { CREDIT_PACK_KEY, creditsPath, listCreditPacks } from "@/lib/billing/credit_packs";
import { resolveAppReturn } from "@/lib/product-routes.mjs";

const nf = new Intl.NumberFormat("en-US");

// Opens the Stripe payment for one credit pack. The price comes from live pricing, never from the browser. Returns { url } or { error }.
export async function buyCreditsAction({ organizationId, credits, pricingVersionId = null, returnTo = null } = {}) {
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) return { error: "auth" };
  if (!isStripeConfigured()) return { error: "stripe_unconfigured" };

  const pricing = await getLivePricing();
  if (!pricing) return { error: "session_failed" };
  if (pricingVersionId !== pricing.versionId) return { error: "price_changed" };
  const pack = listCreditPacks(pricing.usageRates).find((item) => item.credits === credits);
  if (!pack) return { error: "session_failed" };

  const organization = await getBuyerOrganization(supabase, organizationId);
  if (!organization) return { error: "invalid_org" };
  const balance = await getAiCredits(organization.id);
  if (!balance) return { error: "credits_unavailable" };
  if (!balance.active) return { error: "no_plan" };

  const appPath = resolveAppReturn(returnTo)?.path;
  const size = `${nf.format(pack.credits)} AI credits`;
  return openCheckout({
    user,
    amountCents: pack.cents,
    name: size,
    description: `One-time payment for ${organization.name || "your organization"}. Your plan stays the same.`,
    metadata: { kind: CREDIT_PACK_KEY, credits: String(pack.credits) },
    successPath: creditsPath(organization.id, { returnTo: appPath, paid: true }),
    cancelPath: creditsPath(organization.id, { returnTo: appPath }),
    order: {
      organizationId: organization.id,
      planKey: CREDIT_PACK_KEY,
      billingInterval: "once",
      metrics: { aiCredits: pack.credits },
      pricingVersionId: pricing.versionId,
    },
  });
}
