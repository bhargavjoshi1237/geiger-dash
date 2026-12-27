import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleAlert } from "lucide-react";
import { Header } from "@/components/header";
import Footer from "@geiger/ui/footer";
import { GridBackdrop } from "@/components/grid-backdrop";
import { Button } from "@geiger/ui";
import { getStripe, isStripeConfigured } from "@/lib/stripe/server";
import { completeCheckout } from "@/lib/billing/store";
import { CheckoutCompletedTracker } from "@/components/pricing/checkout_completed_tracker";

export const dynamic = "force-dynamic";

function formatUsd(amountCents) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "usd" }).format(
    (amountCents || 0) / 100,
  );
}

async function retrieveSession(sessionId) {
  if (!sessionId || !isStripeConfigured()) return null;
  try {
    const stripe = getStripe();
    return await stripe.checkout.sessions.retrieve(sessionId);
  } catch (error) {
    console.error("[pricing.success]", error?.message || error);
    return null;
  }
}

export default async function CheckoutSuccessPage({ searchParams }) {
  const params = await searchParams;
  const sessionId = typeof params?.session_id === "string" ? params.session_id : null;
  const session = await retrieveSession(sessionId);

  const paid = session?.payment_status === "paid";

  // Finalize here too (idempotent) so a successful payment is persisted even
  // when the Stripe webhook secret isn't configured. The webhook remains the
  // authoritative path; this is the belt-and-suspenders fallback.
  let planSaved = false;
  if (session && paid) {
    const result = await completeCheckout({
      sessionId: session.id,
      paymentIntent: typeof session.payment_intent === "string" ? session.payment_intent : null,
      amountCents: session.amount_total,
      customerEmail: session.customer_details?.email || null,
    });
    planSaved = result === "done";
  }

  const amount = session ? formatUsd(session.amount_total) : null;
  const email = session?.customer_details?.email || null;
  const planName = session?.metadata?.planId
    ? session.metadata.planId.charAt(0).toUpperCase() + session.metadata.planId.slice(1)
    : null;

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <GridBackdrop variant="subtle" />
      <Header />
      {paid ? (
        <CheckoutCompletedTracker
          sessionId={session.id}
          planId={session.metadata?.planId || null}
          amountUsd={(session.amount_total || 0) / 100}
        />
      ) : null}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-28 sm:py-36">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface-card p-8 text-center">
          <span
            className={`mx-auto flex size-14 items-center justify-center rounded-full border ${
              planSaved
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400"
            }`}
          >
            {planSaved ? <CheckCircle2 className="size-7" /> : <CircleAlert className="size-7" />}
          </span>

          <h1 className="mt-6 text-2xl font-semibold tracking-tight">
            {planSaved ? "Payment successful" : paid ? "Payment received" : "Thanks for your order"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {planSaved
              ? "Your payment has been processed and your plan is active."
              : paid
                ? "Your payment went through, but your plan isn't active yet. We keep trying to add it, so refresh this page in a few minutes. If it still isn't there, contact support and we'll sort it out."
                : "We're confirming your payment. This can take a moment to settle."}
          </p>

          {session ? (
            <dl className="mt-6 space-y-2.5 rounded-xl border border-border bg-background/50 p-4 text-left text-sm">
              {planName ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Plan</dt>
                  <dd className="font-medium">{planName}</dd>
                </div>
              ) : null}
              {amount ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="font-semibold tabular-nums">{amount}</dd>
                </div>
              ) : null}
              {email ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Receipt to</dt>
                  <dd className="ph-no-capture truncate font-medium">{email}</dd>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-6 rounded-xl border border-border bg-background/50 p-4 text-xs text-muted-foreground">
              We couldn&apos;t load the order details, but your payment may still have
              completed. Check your email for a receipt.
            </p>
          )}

          <div className="mt-8 flex flex-col gap-2">
            {paid && !planSaved ? (
              <Button asChild variant="outline" className="w-full">
                <Link href="/contact/support">Contact support</Link>
              </Button>
            ) : null}
            <Button asChild className="w-full">
              <Link href="/org">
                Go to your workspace
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="ghost" className="w-full">
              <Link href="/pricing">Back to pricing</Link>
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
