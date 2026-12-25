import { NextResponse } from "next/server";
import { getStripe, isStripeConfigured } from "@/lib/stripe/server";
import { completeCheckout } from "@/lib/billing/store";

// Stripe needs the Node runtime (raw body + crypto) — not Edge.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Receives Stripe events. Signature is verified against
// GEIGER_STRIPE_WEBHOOK_SECRET (add it in Vercel + via `stripe listen` locally).
// The success page finalizes too; the webhook is the durable, server-trusted
// record of a completed payment, so it answers 500 until the plan is saved and
// Stripe sends the event again.
export async function POST(request) {
  const stripe = getStripe();
  const secret = process.env.GEIGER_STRIPE_WEBHOOK_SECRET;

  if (!isStripeConfigured() || !stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  const body = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (error) {
    console.error("[stripe.webhook] signature verification failed:", error?.message || error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      // Bank transfers and similar methods settle after checkout and arrive as the second event.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.payment_status === "paid") {
          const result = await completeCheckout({
            sessionId: session.id,
            paymentIntent:
              typeof session.payment_intent === "string" ? session.payment_intent : null,
            amountCents: session.amount_total,
            customerEmail: session.customer_details?.email || null,
          });
          // Other products share this Stripe account; only Dash checkouts carry a plan id, so theirs are acknowledged.
          if (result === "failed" || (result === "unknown" && session.metadata?.planId)) {
            console.error("[stripe.webhook] plan not saved for session", session.id, result);
            return NextResponse.json({ error: "Plan not saved" }, { status: 500 });
          }
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const intent = event.data.object;
        console.warn("[stripe.webhook] payment failed", intent.id, intent.last_payment_error?.message);
        break;
      }
      default:
        // Other event types are acknowledged but not acted on.
        break;
    }
  } catch (error) {
    console.error("[stripe.webhook] handler error:", error?.message || error);
    return NextResponse.json({ error: "Handler error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
