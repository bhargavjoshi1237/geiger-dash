import { getAnalyticsConsent } from "./consent";
import { isLiveSite, isPublicSite } from "./public-site";

const gaId = process.env.NEXT_PUBLIC_GEIGER_GA_MEASUREMENT_ID;

// GA's history listener fires on pushState; setting Google's opt-out flag before Next navigates keeps app pages out of GA.
export function muteGoogleAnalytics(pathname) {
  if (!gaId) return;
  const { hostname } = window.location;
  const allowed = getAnalyticsConsent() === "granted" && isLiveSite(hostname) && isPublicSite(hostname, pathname);
  window[`ga-disable-${gaId}`] = !allowed;
}
