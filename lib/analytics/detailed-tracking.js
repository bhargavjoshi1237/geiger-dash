import posthog from "posthog-js";
import { getAnalyticsConsent } from "./consent";
import { isRecordedPage } from "./public-site";

// Session recordings, click capture and heatmaps switch together.
export const detailedTrackingConfig = (on) => ({
  disable_session_recording: !on,
  autocapture: on,
  capture_heatmaps: on,
});

export function allowsDetailedTracking(pathname) {
  return getAnalyticsConsent() === "granted" && isRecordedPage(window.location.hostname, pathname);
}

export function setDetailedTracking(on) {
  if (!posthog.__loaded || posthog.config.disable_session_recording === !on) return;
  posthog.set_config(detailedTrackingConfig(on));
}

// Without consent PostHog runs cookieless; opting in or out moves it between the two modes. It remembers the last one.
export function applyPostHogConsent(pathname) {
  if (!posthog.__loaded) return;
  const granted = getAnalyticsConsent() === "granted";
  if (!granted) setDetailedTracking(false);
  if (granted && !posthog.has_opted_in_capturing()) posthog.opt_in_capturing();
  if (!granted && posthog.has_opted_in_capturing()) posthog.opt_out_capturing();
  setDetailedTracking(allowsDetailedTracking(pathname));
}
