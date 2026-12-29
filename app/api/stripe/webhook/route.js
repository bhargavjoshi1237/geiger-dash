import { NextResponse } from "next/server";
import { getStripe, isStripeConfigured } from "@/lib/stripe/server";
import { finishCheckout } from "@/lib/billing/checkout";
import { CREDIT_PACK_KEY } from "@/lib/billing/credit_packs";
import { returnCreditPack } from "@/lib/billing/store";

// Stripe needs the Node runtime (raw body + crypto) — not Edge.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// How a dispute ends when the money stays with us; an inquiry that goes no further closes as warning_closed.
const KEPT_PAYMENT = new Set(["won", "warning_closed"]);

// The durable record of a completed payment (the return pages finish it too), and of credit packs refunded or disputed later.
// It answers 500 until the change is saved, so Stripe sends the event again.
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
          const result = await finishCheckout(session);
          // Other products share this Stripe account; only Dash checkouts carry a plan id or the pack kind, so theirs are acknowledged.
          const isDashOrder = Boolean(session.metadata?.planId) || session.metadata?.kind === CREDIT_PACK_KEY;
          if (result === "failed" || (result === "unknown" && isDashOrder)) {
            console.error("[stripe.webhook] order not saved for session", session.id, result);
            return NextResponse.json({ error: "Order not saved" }, { status: 500 });
          }
        }
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object;
        const result = await returnCreditPack({
          paymentIntent: charge.payment_intent,
          refundedShare: charge.amount ? charge.amount_refunded / charge.amount : 0,
        });
        // A pack can be refunded before its order is saved, so that refund waits for it. Everything else on this account is acknowledged.
        if (result === "failed" || (result === "unknown" && charge.metadata?.kind === CREDIT_PACK_KEY)) {
          console.error("[stripe.webhook] refund not saved for charge", charge.id, result);
          return NextResponse.json({ error: "Refund not saved" }, { status: 500 });
        }
        break;
      }
      case "charge.dispute.created":
      case "charge.dispute.closed": {
        const dispute = event.data.object;
        const disputed = event.type === "charge.dispute.created";
        if (!disputed && !KEPT_PAYMENT.has(dispute.status)) break;
        if ((await returnCreditPack({ paymentIntent: dispute.payment_intent, disputed })) === "failed") {
          console.error("[stripe.webhook] dispute not saved", dispute.id);
          return NextResponse.json({ error: "Dispute not saved" }, { status: 500 });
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
