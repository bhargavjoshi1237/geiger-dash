// Cross-app transactional email API.
//
// Other suite apps (geiger-flow, geiger-notes, ...) POST here instead of running
// their own email stack. geiger-dash owns the templates, editing, and sending.
//
//   POST /api/email/send
//   Authorization: Bearer gk_live_xxx        (or x-api-key: gk_live_xxx)
//   Content-Type: application/json
//   {
//     "template": "flow.issue_assigned",
//     "to": "person@example.com",
//     "data": { "recipientName": "Alex", "issueTitle": "...", "issueUrl": "..." },
//     "subject": "optional subject override",
//     "from": "optional From override",
//     "replyTo": "optional reply address",
//     "headers": { "List-Unsubscribe": "optional, see lib/email/events.js for the allowed names" },
//     "attachments": [{ "filename": "meeting.ics", "content": "optional calendar file, base64" }]
//   }
//
// Returns 200 { id, providerId, status } on success.

import { NextResponse } from "next/server";
import { extractApiKey, verifyApiKey } from "@/lib/email/auth";
import { cleanCalendarFiles, cleanEmailHeaders } from "@/lib/email/events";
import { sendRenderedEmail, sendTemplateEmail } from "@/lib/email/send";

export const runtime = "nodejs";

export async function POST(request) {
  const apiKey = await verifyApiKey(extractApiKey(request));
  if (!apiKey) {
    return NextResponse.json(
      { error: "Invalid or missing API key." },
      { status: 401 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { template, to, data, from, subject, html } = body || {};
  const replyTo = typeof body?.replyTo === "string" && !/[\r\n]/.test(body.replyTo) ? body.replyTo.trim() || undefined : undefined;
  const headers = cleanEmailHeaders(body?.headers);
  const attachments = cleanCalendarFiles(body?.attachments);
  const idempotencyKey = request.headers.get("idempotency-key")?.trim().slice(0, 256) || undefined;
  if (!to || (!template && !html)) {
    return NextResponse.json(
      { error: "`to` and either `template` or `html` are required." },
      { status: 400 }
    );
  }

  // Pre-rendered mode: the caller owns its own template library and only wants
  // our delivery and send log. geiger-docs uses this for Documenso's templates.
  const result = html
    ? await sendRenderedEmail({
        to,
        html,
        subject,
        from,
        templateKey: template || null,
        project: apiKey.project,
        apiKeyId: apiKey.id,
        replyTo,
        headers,
        attachments,
        idempotencyKey,
      })
    : await sendTemplateEmail({
        key: template,
        to,
        data: data || {},
        from,
        subject,
        project: apiKey.project,
        apiKeyId: apiKey.id,
        replyTo,
        headers,
        attachments,
        idempotencyKey,
      });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, id: result.id },
      { status: 502 }
    );
  }

  return NextResponse.json({
    id: result.id,
    providerId: result.providerId,
    status: "sent",
  });
}
