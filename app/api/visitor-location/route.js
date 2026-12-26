import { readVisitorLocation } from "@/lib/consent/visitor-location.mjs";

// Locally there are no location headers, which c15t treats as "ask first".
export function GET(request) {
  return Response.json(readVisitorLocation(request.headers), { headers: { "Cache-Control": "private, no-store" } });
}
