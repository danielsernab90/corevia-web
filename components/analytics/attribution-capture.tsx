"use client";

import { useEffect } from "react";

import {
  captureCurrentTouch,
  persistAttribution,
  type AttributionTouch,
} from "@/lib/analytics/attribution";
import {
  CONSENT_CHANGED_WINDOW_EVENT,
  readStoredConsent,
  type ConsentChoices,
} from "@/lib/analytics/consent";

/**
 * The visit that started this page load. Captured once per document so a
 * visitor who accepts cookies after landing on a campaign URL is still
 * attributed correctly (the URL parameters are gone after client-side
 * navigation, but this snapshot is not).
 */
let landingTouch: AttributionTouch | null | undefined;

/**
 * Captures first/latest-touch campaign attribution for CRM hand-off.
 * Renders nothing and never talks to Google; see `lib/analytics/attribution.ts`
 * for the privacy model. Nothing is stored without the visitor's consent, and
 * withdrawing consent removes the stored record.
 */
export function AttributionCapture() {
  useEffect(() => {
    if (landingTouch === undefined) landingTouch = captureCurrentTouch();

    const apply = (choices: ConsentChoices | null) => {
      persistAttribution(landingTouch ?? null, choices);
    };

    const stored = readStoredConsent();
    apply(stored ? { analytics: stored.analytics, advertising: stored.advertising } : null);

    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<ConsentChoices>).detail;
      if (detail && typeof detail.analytics === "boolean") apply(detail);
    };
    window.addEventListener(CONSENT_CHANGED_WINDOW_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGED_WINDOW_EVENT, onChange);
  }, []);

  return null;
}
