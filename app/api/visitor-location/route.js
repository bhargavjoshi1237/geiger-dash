// Vercel sets these headers at its edge; locally they are missing, which c15t treats as "ask first".
export function GET(request) {
  return Response.json(
    {
      country: request.headers.get("x-vercel-ip-country") || undefined,
      region: request.headers.get("x-vercel-ip-country-region") || undefined,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
