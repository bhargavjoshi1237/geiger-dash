"use client";

import { useLayoutEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { allowsDetailedTracking, setDetailedTracking } from "@/lib/analytics/detailed-tracking";
import { useIsPublicPage } from "./use-analytics-consent";

const HAS_ANALYTICS = Boolean(
  process.env.NEXT_PUBLIC_GEIGER_POSTHOG_PROJECT_TOKEN || process.env.NEXT_PUBLIC_GEIGER_GA_MEASUREMENT_ID,
);

// c15t and its country rules load after the page, and only on public pages.
const ConsentManager = dynamic(() => import("./consent-manager"), { ssr: false });

export function ConsentMount() {
  const pathname = usePathname();
  const isPublic = useIsPublicPage();

  // Runs once the new page is on screen, so recording never starts early and stops if a link redirected into the app.
  useLayoutEffect(() => {
    setDetailedTracking(allowsDetailedTracking(pathname));
  }, [pathname]);

  return HAS_ANALYTICS && isPublic ? <ConsentManager /> : null;
}
