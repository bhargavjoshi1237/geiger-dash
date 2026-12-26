"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { getAnalyticsConsent, onAnalyticsConsentChange } from "@/lib/analytics/consent";
import { isPublicSite } from "@/lib/analytics/public-site";

const noopSubscribe = () => () => {};

// "granted", "denied", or null until c15t has worked out the visitor's rule.
export function useAnalyticsConsent() {
  return useSyncExternalStore(onAnalyticsConsentChange, getAnalyticsConsent, () => null);
}

export function useIsPublicPage() {
  const pathname = usePathname();
  const hostname = useSyncExternalStore(noopSubscribe, () => window.location.hostname, () => null);
  return hostname !== null && isPublicSite(hostname, pathname);
}
