export const productRouteRewrites = [
  {
    source: "/notes",
    destination: "https://geigernotes.vercel.app/notes",
  },
  {
    source: "/notes/:path*",
    destination: "https://geigernotes.vercel.app/notes/:path*",
  },
  {
    source: "/assets",
    destination: "https://geigerassets.vercel.app/assets",
  },
  {
    source: "/assets/:path*",
    destination: "https://geigerassets.vercel.app/assets/:path*",
  },
  {
    source: "/flow",
    destination: "https://geigerflow.vercel.app/flow",
  },
  {
    source: "/flow/:path*",
    destination: "https://geigerflow.vercel.app/flow/:path*",
  },
  {
    source: "/forms",
    destination: "https://geigerforms.vercel.app",
  },
  {
    source: "/forms/:path*",
    destination: "https://geigerforms.vercel.app/:path*",
  },
  {
    source: "/form/:path*",
    destination: "https://geigerforms.vercel.app/form/:path*",
  },
  {
    source: "/events",
    destination: "https://geigerevents.vercel.app/events",
  },
  {
    source: "/events/:path*",
    destination: "https://geigerevents.vercel.app/events/:path*",
  },
  {
    source: "/campaign",
    destination: "https://geigercampaign.vercel.app/campaign",
  },
  {
    source: "/campaign/:path*",
    destination: "https://geigercampaign.vercel.app/campaign/:path*",
  },
  {
    source: "/pods",
    destination: "https://geigerpods.vercel.app/pods",
  },
  {
    source: "/pods/:path*",
    destination: "https://geigerpods.vercel.app/pods/:path*",
  },
  {
    source: "/comms",
    destination: "https://geigercomms.vercel.app/comms",
  },
  {
    source: "/comms/:path*",
    destination: "https://geigercomms.vercel.app/comms/:path*",
  },
  {
    source: "/docs",
    destination: "https://geigerdocs.vercel.app/docs",
  },
  {
    source: "/docs/:path*",
    destination: "https://geigerdocs.vercel.app/docs/:path*",
  },
  {
    source: "/grey",
    destination: "https://geigergrey.vercel.app/grey",
  },
  {
    source: "/grey/:path*",
    destination: "https://geigergrey.vercel.app/grey/:path*",
  },
  {
    source: "/content",
    destination: "https://geigercontent.vercel.app/content",
  },
  {
    source: "/content/:path*",
    destination: "https://geigercontent.vercel.app/content/:path*",
  },
  {
    source: "/property",
    destination: "https://geigerproperty.vercel.app/property",
  },
  {
    source: "/property/:path*",
    destination: "https://geigerproperty.vercel.app/property/:path*",
  },
  {
    source: "/audio",
    destination: "https://geigeraudio.vercel.app/audio",
  },
  {
    source: "/audio/:path*",
    destination: "https://geigeraudio.vercel.app/audio/:path*",
  },
];

const singleWordRoutePattern = /^\/([A-Za-z0-9_-]+)$/;

export const loginNextRouteNames = productRouteRewrites.reduce((routes, rewrite) => {
  const match = rewrite.source.match(singleWordRoutePattern);

  if (match) {
    routes.add(match[1]);
  }

  return routes;
}, new Set());

loginNextRouteNames.add("org");

// Only used to resolve a return path; never visited.
const LOGIN_NEXT_BASE = "https://return.invalid";
// Control characters, spaces and backslashes never appear in a real return path.
const UNSAFE_NEXT = /[\u0000-\u0020\u007f\\]/;
// Returning to these would loop back to sign-in or land on a raw API response.
const NEVER_RETURN_TO = /^\/(?:login|signup|forgot-password|reset-password|auth|api)(?:\/|$)/i;

// Where sign-in sends someone: a product name ("notes"), "org", or any page on this site ("/pricing?plan=basic").
// Anything that could leave the site falls back to the home page.
export function resolveLoginRedirectPath(next) {
  if (typeof next !== "string") return "/";
  if (loginNextRouteNames.has(next)) return `/${next}`;
  if (!next.startsWith("/") || UNSAFE_NEXT.test(next)) return "/";

  let url;
  try {
    url = new URL(next, LOGIN_NEXT_BASE);
  } catch {
    return "/";
  }
  // Resolving can turn "/.//host" into "//host", so the result is checked as well as the input.
  if (url.origin !== LOGIN_NEXT_BASE || url.pathname.startsWith("//")) return "/";
  if (NEVER_RETURN_TO.test(url.pathname)) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}

const MAX_RETURN_LENGTH = 1000;

// The page inside a Geiger app that a purchase started from, as { appId, path }, or null for anything else, so nobody is ever sent off this site.
export function resolveAppReturn(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > MAX_RETURN_LENGTH) return null;
  const path = resolveLoginRedirectPath(value);
  const [, appId, page] = path.split(/[/?#]/);
  if (appId === "org" || !loginNextRouteNames.has(appId) || page === "api") return null;
  return { appId, path };
}
