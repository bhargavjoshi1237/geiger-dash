"use client";

import Link from "next/link";
import { useConsent, useSaveConsents } from "@c15t/react";
import { useHeadlessConsentUI } from "@c15t/react/headless";
import { Button } from "@geiger/ui";

const ASK = {
  title: "Can we record how you use this site?",
  body: "If you accept, we use analytics cookies and record visits to our public pages to learn what people look for. Form fields are hidden. If you decline, we only count visits without cookies.",
  accept: "Accept",
};

const ALREADY_ON = {
  title: "We record how this site is used",
  body: "We use analytics cookies and record visits to our public pages to learn what people look for. Form fields are hidden. If you decline, recording stops and we only count visits without cookies.",
  accept: "OK",
};

// Raise CONSENT_BANNER_VERSION in lib/consent/record.mjs when this wording changes. Both answers carry equal weight.
export function ConsentBanner() {
  const { banner } = useHeadlessConsentUI();
  const recording = useConsent("measurement");
  const save = useSaveConsents();

  if (!banner.isVisible) return null;
  const copy = recording ? ALREADY_ON : ASK;

  return (
    <section
      aria-label="Analytics cookies"
      className="fixed inset-x-4 bottom-4 z-50 rounded-xl border border-border bg-surface-subtle p-4 text-foreground shadow-xl sm:right-auto sm:w-[360px]"
    >
      <p className="text-sm font-medium">{copy.title}</p>
      <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
        {copy.body}{" "}
        <Link href="/privacy#analytics" className="underline underline-offset-2 hover:text-foreground">
          Privacy Policy
        </Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => save({ measurement: false })}>
          Decline
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => save({ measurement: true })}>
          {copy.accept}
        </Button>
      </div>
    </section>
  );
}
