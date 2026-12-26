"use client";

import { useEffect } from "react";
import { ConsentProvider, custom, useConsent, usePolicyResolution, useSaveConsents } from "@c15t/react";
import { registerConsentSaver, setAnalyticsConsent } from "@/lib/analytics/consent";
import { consentTransport } from "@/lib/consent/transport";
import { ConsentBanner } from "./consent-banner";

// PostHog and GA stop by themselves when consent is withdrawn, so c15t doesn't need to reload the page.
const OPTIONS = {
  mode: custom(consentTransport),
  consentCategories: ["necessary", "measurement"],
  clearOnRevocation: { measurement: { cookies: ["_ga", "_ga_*"] } },
  reloadOnConsentRevoked: false,
  networkBlocker: false,
  iframeBlocker: false,
};

// Passes c15t's answer to PostHog and GA, which run outside React.
function AnalyticsConsentSync() {
  const resolved = usePolicyResolution().status === "matched";
  const allowed = useConsent("measurement");
  const save = useSaveConsents();

  useEffect(() => {
    if (resolved) setAnalyticsConsent(allowed ? "granted" : "denied");
  }, [resolved, allowed]);

  useEffect(() => registerConsentSaver((measurement) => save({ measurement })), [save]);

  return null;
}

export default function ConsentManager() {
  return (
    <ConsentProvider options={OPTIONS}>
      <AnalyticsConsentSync />
      <ConsentBanner />
    </ConsentProvider>
  );
}
