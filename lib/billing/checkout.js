// The Stripe side of buying a plan or a credit pack: who may buy, opening the payment page, and finishing a paid session. Server only.
import { headers } from "next/headers";
import { getStripe, isStripeConfigured } from "@/lib/stripe/server";
import { completeCheckout, recordPendingCheckout } from "@/lib/billing/store";

// The live request host for Stripe's return links, so preview deployments work; then the configured app URL, then localhost.
async function resolveOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") || h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto") || "https";
    return `${proto}://${host}`;
  }
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

// The organization someone is buying for, or null. Read through their own client, so getting a row proves they belong to it.
export async function getBuyerOrganization(supabase, organizationId) {
  if (!organizationId) return null;
  const { data } = await supabase
    .from("organizations")
    .select("id, name, metadata")
    .eq("id", organizationId)
    .is("deleted_at", null)
    .maybeSingle();
  return data ?? null;
}

// Opens a one-time Stripe payment and saves its order. `order` is what recordPendingCheckout keeps; paths are on this site.
export async function openCheckout({ user, amountCents, name, description, metadata, successPath, cancelPath, order }) {
  try {
    const stripe = getStripe();
    const origin = await resolveOrigin();

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: user.email || undefined,
      line_items: [
        { quantity: 1, price_data: { currency: "usd", unit_amount: amountCents, product_data: { name, description } } },
      ],
      metadata: { ...metadata, userId: user.id, organizationId: order.organizationId },
      // Stripe copies this to the charge, so a refund says what was bought.
      payment_intent_data: { metadata },
      success_url: `${origin}${successPath}`,
      cancel_url: `${origin}${cancelPath}`,
    });
    if (!session?.url) return { error: "session_failed" };

    // Nobody is sent to pay for an order that couldn't be saved, because nothing could turn that payment into what they bought.
    const recorded = await recordPendingCheckout({
      ...order,
      userId: user.id,
      sessionId: session.id,
      amountCents,
      currency: "usd",
      customerEmail: user.email || null,
    });
    if (!recorded) {
      await stripe.checkout.sessions.expire(session.id).catch((error) => {
        console.error("[billing.checkout.expire]", error?.message || error);
      });
      return { error: "session_failed" };
    }

    return { url: session.url };
  } catch (error) {
    console.error("[billing.checkout]", error?.message || error);
    return { error: "session_failed" };
  }
}

// The Stripe session someone came back from, or null.
export async function readCheckout(sessionId) {
  if (typeof sessionId !== "string" || !sessionId || !isStripeConfigured()) return null;
  try {
    return await getStripe().checkout.sessions.retrieve(sessionId);
  } catch (error) {
    console.error("[billing.checkout.read]", error?.message || error);
    return null;
  }
}

// Saves what a paid session bought. The webhook and the pages people return to all finish through here.
export function finishCheckout(session) {
  return completeCheckout({
    sessionId: session.id,
    paymentIntent: typeof session.payment_intent === "string" ? session.payment_intent : null,
    amountCents: session.amount_total,
    customerEmail: session.customer_details?.email || null,
  });
}
