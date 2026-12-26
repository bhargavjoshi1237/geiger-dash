// Cloudflare sits in front of Vercel, so Vercel's own headers describe Cloudflare's server, not the visitor.
// An empty answer makes c15t ask first, so anything uncertain is left out rather than guessed.
export function readVisitorLocation(headers) {
  const viaCloudflare = Boolean(headers.get("cf-ray"));
  const country = headers.get(viaCloudflare ? "cf-ipcountry" : "x-vercel-ip-country");
  const region = headers.get(viaCloudflare ? "cf-region-code" : "x-vercel-ip-country-region");

  // Cloudflare sends XX for an unknown country and T1 for Tor.
  if (!/^[A-Z]{2}$/.test(country ?? "") || country === "XX") return {};
  return region ? { country, region } : { country };
}
