// Receives Resend's signed delivery events and passes each one to the product that sent the email.
//
//   POST /api/email/webhook   (Resend webhook, verified with RESEND_WEBHOOK_SECRET)

import { NextResponse } from "next/server";
import { Resend } from "resend";
import { toProductEvent } from "@/lib/email/events";
import { emailServiceClient } from "@/lib/email/service";

export const runtime = "nodejs";

// An event can beat our own log update, so an unknown id is retried for this long before it is let go.
const UNKNOWN_RETRY_MS = 10 * 60_000;

// Products that want delivery events, keyed by the project on their email API key.
function subscriberFor(project) {
  if (project === "geiger-campaign") {
    return {
      url: process.env.CAMPAIGN_EMAIL_EVENTS_URL || "https://geiger.studio/campaign/api/webhooks/email",
      secret: process.env.CAMPAIGN_EMAIL_EVENTS_SECRET,
    };
  }
  // Events and Comms join once their shared secret is set.
  if (project === "geiger-events" && process.env.EVENTS_EMAIL_EVENTS_SECRET) {
    return {
      url: process.env.EVENTS_EMAIL_EVENTS_URL || "https://geiger.studio/events/e/m/delivery",
      secret: process.env.EVENTS_EMAIL_EVENTS_SECRET,
    };
  }
  if (project === "geiger-comms" && process.env.COMMS_EMAIL_EVENTS_SECRET) {
    return {
      url: process.env.COMMS_EMAIL_EVENTS_URL || "https://geiger.studio/comms/api/email/events",
      secret: process.env.COMMS_EMAIL_EVENTS_SECRET,
    };
  }
  return null;
}

export async function POST(request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });

  const payload = await request.text();
  let event;
  try {
    event = new Resend(process.env.RESEND_API_KEY || "re_unused").webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") || "",
        timestamp: request.headers.get("svix-timestamp") || "",
        signature: request.headers.get("svix-signature") || "",
      },
      webhookSecret: secret,
    });
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  const productEvent = toProductEvent(event);
  if (!productEvent) return NextResponse.json({ ok: true, ignored: true });

  const supabase = emailServiceClient();
  const { data: message, error } = await supabase
    .from("messages")
    .select("id, project")
    .eq("provider_id", productEvent.providerId)
    .limit(1)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Couldn't read the send log." }, { status: 500 });
  if (!message) {
    const age = Date.now() - Date.parse(productEvent.at || 0);
    return age < UNKNOWN_RETRY_MS
      ? NextResponse.json({ error: "Not logged yet." }, { status: 503 })
      : NextResponse.json({ ok: true, unknown: true });
  }

  if (productEvent.type === "bounced" || productEvent.type === "complained") {
    const label = productEvent.type === "complained" ? "Marked as spam" : "Bounced";
    await supabase
      .from("messages")
      .update({ error: productEvent.reason ? `${label}: ${productEvent.reason}` : label })
      .eq("id", message.id);
  }

  const subscriber = subscriberFor(message.project);
  if (!subscriber) return NextResponse.json({ ok: true });
  if (!subscriber.secret) return NextResponse.json({ error: "Product events are not configured." }, { status: 503 });

  // A failed hand-over answers 502 so Resend tries again.
  const delivered = await fetch(subscriber.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${subscriber.secret}` },
    body: JSON.stringify({ ...productEvent, messageId: message.id }),
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  }).then((res) => res.ok, () => false);

  return delivered
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Couldn't reach the product." }, { status: 502 });
}
