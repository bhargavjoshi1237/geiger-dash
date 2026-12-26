import posthog from "posthog-js";
import { POSTHOG_RELAY_PATH } from "@/lib/analytics/posthog-relay.mjs";
import { onAnalyticsConsentChange } from "@/lib/analytics/consent";
import {
  allowsDetailedTracking,
  applyPostHogConsent,
  detailedTrackingConfig,
  setDetailedTracking,
} from "@/lib/analytics/detailed-tracking";
import { muteGoogleAnalytics } from "@/lib/analytics/google-analytics";
import { isLiveSite } from "@/lib/analytics/public-site";

const token = process.env.NEXT_PUBLIC_GEIGER_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_GEIGER_POSTHOG_HOST;

muteGoogleAnalytics(window.location.pathname);

export function onRouterTransitionStart(url) {
  const { pathname } = new URL(url, window.location.href);
  muteGoogleAnalytics(pathname);
  // Only stops here: ConsentMount restarts recording once the public page is on screen.
  if (!allowsDetailedTracking(pathname)) setDetailedTracking(false);
}

const INTERNAL_KEY = "geiger_internal_traffic";

// Visiting any page with ?internal=on marks this browser as the team's own and stops PostHog on it; ?internal=off undoes it.
function isInternalBrowser() {
  try {
    const flag = new URLSearchParams(window.location.search).get("internal");
    if (flag === "on") window.localStorage.setItem(INTERNAL_KEY, "1");
    if (flag === "off") window.localStorage.removeItem(INTERNAL_KEY);
    return window.localStorage.getItem(INTERNAL_KEY) === "1";
  } catch {
    return false;
  }
}

if (token && host && isLiveSite(window.location.hostname) && !isInternalBrowser()) {
  posthog.init(token, {
    api_host: POSTHOG_RELAY_PATH,
    ui_host: host,
    defaults: "2026-01-30",
    capture_pageview: "history_change",
    // Cookieless until c15t allows analytics (consent-manager.jsx); "on_reject" also allows the switch that recordings need.
    cookieless_mode: "on_reject",
    opt_out_capturing_by_default: true,
    ...detailedTrackingConfig(false),
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "[contenteditable], [contenteditable] *",
      blockSelector: "[data-sonner-toast], img[src^='data:'], img[src^='blob:']",
    },
    capture_performance: { web_vitals: false },
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    person_profiles: "identified_only",
  });
}

onAnalyticsConsentChange(() => {
  const { pathname } = window.location;
  applyPostHogConsent(pathname);
  muteGoogleAnalytics(pathname);
});
