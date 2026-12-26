"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { useAnalyticsConsent, useIsPublicPage } from "./use-analytics-consent";

const GA_ID = process.env.NEXT_PUBLIC_GEIGER_GA_MEASUREMENT_ID;

// Loads GA4 on public pages once c15t allows analytics; instrumentation-client.js mutes it after a hop into the app.
export function PublicGoogleAnalytics() {
  const consent = useAnalyticsConsent();
  const isPublic = useIsPublicPage();

  if (!GA_ID || consent !== "granted" || !isPublic) return null;
  return <GoogleAnalytics gaId={GA_ID} />;
}
