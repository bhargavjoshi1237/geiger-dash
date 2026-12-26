"use client";

import { Button } from "@geiger/ui";
import { chooseAnalyticsConsent } from "@/lib/analytics/consent";
import { useAnalyticsConsent } from "./use-analytics-consent";

// Lets a visitor change their analytics choice at any time, from the Privacy Policy.
export function ConsentSettings() {
  const consent = useAnalyticsConsent();
  const isOn = consent === "granted";

  return (
    <div className="my-6 flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-muted-foreground" aria-live="polite">
        Analytics cookies and recordings are {isOn ? "on" : "off"} in this browser.
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={consent === null}
        onClick={() => chooseAnalyticsConsent(!isOn)}
      >
        {isOn ? "Turn off" : "Turn on"}
      </Button>
    </div>
  );
}
